import { getSkillsByDomain, SKILL_MAP } from './curriculum';
import {
  computeRetrievability,
  getEffectiveNow,
  getRecommendedDifficulty,
  getRecommendedScaffoldLevel,
  isSkillMastered,
} from './fireEngine';
import { getFireCompressedDueSkills, pickNextBestSkill } from './scheduler';
import type {
  DomainFilter,
  LearnerProfile,
  Modality,
  QuestItem,
} from './types';

export interface FlowContext {
  domainFilter: DomainFilter;
  /** Optional focused skill chosen by tapping a star (auto-releases once mastered!) */
  focusSkillId: string | null;
  /** Whether the focused skill was already mastered when the flow began */
  focusStartedMastered?: boolean;
  /** Step counter inside the continuous flow (0, 1, 2...) */
  stepIndex: number;
  /** Recent skill IDs served to keep variety fresh */
  recentSkillIds: string[];
  /** Recent modalities served so we rotate recognize -> write -> blend -> build */
  recentModalities: Modality[];
  /** Pending remediation skill injected after a struggle */
  pendingRemediationSkillId: string | null;
}

/**
 * Picks the ideal modality for a skill so the child NEVER gets boring identical drills
 * and practices BOTH recognition AND generative production (drawing / building / blending).
 */
function pickModalityForSkill(
  skillId: string,
  profile: LearnerProfile,
  recentModalities: Modality[]
): Modality {
  const prog = profile.skills[skillId];
  const lastMod = recentModalities[recentModalities.length - 1];

  // Letter sets & early counting/subitizing rotate between Recognition and Freehand Writing!
  if (
    skillId === 'r-satpin' ||
    skillId === 'r-mdgock' ||
    skillId === 'r-eurhb' ||
    skillId === 'r-vwxyz' ||
    skillId === 'm-subitize' ||
    skillId === 'm-count-10'
  ) {
    const alreadyWrote = prog?.demonstratedModalities?.includes('write');
    if (lastMod !== 'write' && (!alreadyWrote || (prog?.attempts ?? 0) % 2 === 1)) {
      return 'write';
    }
    return 'recognize';
  }

  // Number bonds, addition, skip counting & arrays use proportional Cuisenaire / direct manipulation!
  if (
    skillId === 'm-make-5' ||
    skillId === 'm-make-10' ||
    skillId === 'm-add-10' ||
    skillId === 'm-add-20' ||
    skillId === 'm-skip-count' ||
    skillId === 'm-arrays'
  ) {
    return lastMod === 'manipulate' ? 'build' : 'manipulate';
  }

  // Finnish syllable/word reading rotates Slide-Blending <-> Elkonin Drag-Building!
  if (
    skillId === 'r-cvc-blend' ||
    skillId === 'r-digraphs' ||
    skillId === 'r-blends' ||
    skillId === 'r-magic-e' ||
    skillId === 'r-vowel-teams' ||
    skillId === 'r-r-controlled'
  ) {
    return lastMod === 'blend' ? 'build' : 'blend';
  }

  if (skillId === 'r-cvc-spell') {
    return lastMod === 'build' ? 'write' : 'build';
  }

  if (skillId === 'r-compounds' || skillId === 'r-prefixes' || skillId === 'r-suffixes' || skillId === 'r-roots') {
    return 'build';
  }

  return 'recognize';
}

/**
 * Picks the very next micro-task in a Continuous Adaptive Flow:
 * - Zero artificial 6-question stop walls
 * - Automatically releases focusSkillId once mastered and flows smoothly into the newly unlocked frontier!
 * - Every 4th step weaves in a FIRe-compressed spaced review or cross-skill interleave for freshness
 * - Injects a gentle remediation warm-up if a prerequisite was rusty
 * - Pulls recorded confusion pairs so tricky contrasts get resolved directly
 */
export function pickNextFlowItem(
  profile: LearnerProfile,
  ctx: FlowContext,
  nowMs = getEffectiveNow(profile)
): { item: QuestItem; nextFocusSkillId: string | null } {
  // 1. Pending prerequisite remediation warm-up takes immediate gentle priority
  if (ctx.pendingRemediationSkillId && SKILL_MAP[ctx.pendingRemediationSkillId]) {
    const remId = ctx.pendingRemediationSkillId;
    return {
      item: {
        id: `flow-rem-${remId}-${ctx.stepIndex}-${Math.random().toString(36).slice(2, 5)}`,
        skillId: remId,
        role: 'remediation',
        scaffoldLevel: 2,
        difficulty: 1,
        preferredModality: pickModalityForSkill(remId, profile, ctx.recentModalities),
      },
      nextFocusSkillId: ctx.focusSkillId,
    };
  }

  // 2. Release focus skill smoothly once it transitions to mastered (or after 3 replay steps if started mastered).
  // Never wipe focusSkillId on stepIndex === 0 so replaying already-mastered or due skills always works!
  let activeFocus = ctx.focusSkillId;
  if (activeFocus && ctx.stepIndex > 0 && isSkillMastered(profile.skills[activeFocus])) {
    const focusProg = profile.skills[activeFocus];
    const justMastered =
      focusProg?.masteredAt !== undefined &&
      nowMs - focusProg.masteredAt >= 0 &&
      nowMs - focusProg.masteredAt <= 60_000;

    if (ctx.focusStartedMastered === true) {
      if (ctx.stepIndex >= 3) {
        activeFocus = null;
      }
    } else if (ctx.focusStartedMastered === false) {
      activeFocus = null;
    } else if (justMastered || ctx.stepIndex >= 3) {
      activeFocus = null;
    }
  }

  // 3. Every 4th step (index 3, 7, 11...), weave in a FIRe-compressed due review or adjacent interleave
  const isInterleaveTurn = ctx.stepIndex > 0 && ctx.stepIndex % 4 === 3;
  if (isInterleaveTurn) {
    const due = getFireCompressedDueSkills(profile, ctx.domainFilter, nowMs).filter(
      (id) => id !== activeFocus && id !== ctx.recentSkillIds[ctx.recentSkillIds.length - 1]
    );
    if (due.length > 0) {
      const revId = due[0];
      const prog = profile.skills[revId];
      return {
        item: {
          id: `flow-rev-${revId}-${ctx.stepIndex}-${Math.random().toString(36).slice(2, 5)}`,
          skillId: revId,
          role: 'review',
          scaffoldLevel: getRecommendedScaffoldLevel(prog),
          difficulty: getRecommendedDifficulty(prog),
          preferredModality: pickModalityForSkill(revId, profile, ctx.recentModalities),
        },
        nextFocusSkillId: activeFocus,
      };
    }

    // Or pick an adjacent mastered skill (or opposite domain in 'all' mode!) for lively variety
    const pool =
      ctx.domainFilter === 'all'
        ? [...getSkillsByDomain('math'), ...getSkillsByDomain('reading')]
        : getSkillsByDomain(ctx.domainFilter);
    const masteredOthers = pool
      .filter(
        (s) =>
          s.id !== activeFocus &&
          s.id !== ctx.recentSkillIds[ctx.recentSkillIds.length - 1] &&
          isSkillMastered(profile.skills[s.id])
      )
      .sort(
        (a, b) =>
          computeRetrievability(profile.skills[a.id], nowMs) -
          computeRetrievability(profile.skills[b.id], nowMs)
      );
    if (masteredOthers.length > 0) {
      const pickId = masteredOthers[0].id;
      const prog = profile.skills[pickId];
      return {
        item: {
          id: `flow-int-${pickId}-${ctx.stepIndex}-${Math.random().toString(36).slice(2, 5)}`,
          skillId: pickId,
          role: 'interleave',
          scaffoldLevel: 0,
          difficulty: getRecommendedDifficulty(prog),
          preferredModality: pickModalityForSkill(pickId, profile, ctx.recentModalities),
        },
        nextFocusSkillId: activeFocus,
      };
    }
  }

  // 4. Primary Frontier / ZPD Skill (in 'all' mode, gently alternate Math & Reading frontiers!)
  let targetId = activeFocus;
  if (!targetId) {
    if (ctx.domainFilter === 'all') {
      const lastId = ctx.recentSkillIds[ctx.recentSkillIds.length - 1];
      const lastDomain = lastId ? SKILL_MAP[lastId]?.domain : undefined;
      // Switch domains every 2 steps in mixed mode so play feels rich & balanced
      const prevTwoSameDomain =
        ctx.recentSkillIds.length >= 2 &&
        SKILL_MAP[ctx.recentSkillIds[ctx.recentSkillIds.length - 1]]?.domain ===
          SKILL_MAP[ctx.recentSkillIds[ctx.recentSkillIds.length - 2]]?.domain;
      const desiredDomain =
        prevTwoSameDomain && lastDomain
          ? lastDomain === 'math'
            ? 'reading'
            : 'math'
          : lastDomain ?? 'reading';
      targetId = pickNextBestSkill(profile, desiredDomain, nowMs);
    } else {
      targetId = pickNextBestSkill(profile, ctx.domainFilter, nowMs);
    }
  }

  const prog = profile.skills[targetId];
  const recentConfusion = (profile.confusions ?? []).find(
    (c) => c.skillId === targetId && c.count >= 1
  );

  return {
    item: {
      id: `flow-tgt-${targetId}-${ctx.stepIndex}-${Math.random().toString(36).slice(2, 5)}`,
      skillId: targetId,
      role: 'target',
      scaffoldLevel: getRecommendedScaffoldLevel(prog),
      difficulty: getRecommendedDifficulty(prog),
      preferredModality: pickModalityForSkill(targetId, profile, ctx.recentModalities),
      confusionContrast: recentConfusion
        ? { expected: recentConfusion.expected, distractor: recentConfusion.chosen }
        : undefined,
    },
    nextFocusSkillId: activeFocus,
  };
}
