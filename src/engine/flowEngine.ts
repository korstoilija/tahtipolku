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
  /** Consecutive clean first-try solves (drives anti-boredom difficulty & stretch escalation) */
  consecutiveCleanSolves?: number;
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

  // Missing addend rotates Cuisenaire mystery rod ('build') <-> 'recognize'
  if (skillId === 'm-missing-addend') {
    return lastMod === 'build' ? 'recognize' : 'build';
  }

  // Finnish syllable/word reading rotates Slide-Blending <-> Elkonin Drag-Building!
  if (
    skillId === 'r-cvc-blend' ||
    skillId === 'r-digraphs' ||
    skillId === 'r-blends'
  ) {
    return lastMod === 'blend' ? 'build' : 'blend';
  }

  // Long/short quantity (r-magic-e) rotates Slide-Blending -> Build -> Multi-letter Write!
  if (skillId === 'r-magic-e') {
    if (lastMod === 'blend') return 'build';
    if (lastMod === 'build') return 'write';
    return 'blend';
  }

  // Vowel teams & r-controlled rotate Blend -> Build -> Sentence Decode ('recognize')!
  if (skillId === 'r-vowel-teams' || skillId === 'r-r-controlled') {
    if (lastMod === 'blend') return 'build';
    if (lastMod === 'build') return 'recognize';
    return 'blend';
  }

  // Spelling rotates Elkonin Build <-> Multi-letter Write!
  if (skillId === 'r-cvc-spell') {
    return lastMod === 'build' ? 'write' : 'build';
  }

  // Compound words rotate MorphemeSnap ('build') <-> Sentence Decode ('recognize')!
  if (skillId === 'r-compounds') {
    return lastMod === 'build' ? 'recognize' : 'build';
  }

  if (skillId === 'r-prefixes' || skillId === 'r-suffixes' || skillId === 'r-roots') {
    return 'build';
  }

  return 'recognize';
}

/**
 * Picks the most generative modality for a skill when the learner is breezing through
 * (write / build / decodable sentence) instead of passive recognition drills.
 */
function pickEscalatedModality(
  skillId: string,
  profile: LearnerProfile,
  recentModalities: Modality[]
): Modality {
  const lastMod = recentModalities[recentModalities.length - 1];

  // Letter sets, early counting, spelling & quantity -> freehand / multi-box writing!
  if (
    skillId === 'r-satpin' ||
    skillId === 'r-mdgock' ||
    skillId === 'r-eurhb' ||
    skillId === 'r-vwxyz' ||
    skillId === 'm-subitize' ||
    skillId === 'm-count-10' ||
    skillId === 'r-cvc-spell' ||
    skillId === 'r-magic-e'
  ) {
    return 'write';
  }

  // Decodable sentence skills -> push into real Finnish sentence decoding ('recognize') or building
  if (skillId === 'r-vowel-teams' || skillId === 'r-r-controlled' || skillId === 'r-compounds') {
    return lastMod === 'recognize' ? 'build' : 'recognize';
  }

  // Blending & morphology -> active word/morpheme building
  if (
    skillId === 'r-cvc-blend' ||
    skillId === 'r-digraphs' ||
    skillId === 'r-blends' ||
    skillId === 'r-prefixes' ||
    skillId === 'r-suffixes' ||
    skillId === 'r-roots'
  ) {
    return 'build';
  }

  // Proportional Cuisenaire / direct construction math skills
  if (
    skillId === 'm-make-5' ||
    skillId === 'm-make-10' ||
    skillId === 'm-add-10' ||
    skillId === 'm-add-20' ||
    skillId === 'm-skip-count' ||
    skillId === 'm-arrays' ||
    skillId === 'm-missing-addend'
  ) {
    return 'build';
  }

  return pickModalityForSkill(skillId, profile, recentModalities);
}

/**
 * Finds an exciting Stretch Frontier skill one tier ahead in the DAG whose prerequisites
 * are at least partially in progress or newly unlocked, so bright kids constantly taste
 * next-level material instead of getting stuck in easy drills.
 */
function pickStretchSkill(
  profile: LearnerProfile,
  domainFilter: DomainFilter,
  baseSkillId: string,
  recentSkillIds: string[]
): string | null {
  const baseNode = SKILL_MAP[baseSkillId];
  if (!baseNode) return null;

  const targetDomain = domainFilter === 'all' ? baseNode.domain : domainFilter;
  const domainSkills = getSkillsByDomain(targetDomain);
  const lastSkillId = recentSkillIds[recentSkillIds.length - 1];
  const nextTier = baseNode.tier + 1;

  const scoreCandidate = (skill: (typeof domainSkills)[number]): number => {
    const prereqs = skill.prerequisites;
    const dependsOnBase = prereqs.some((p) => p.id === baseSkillId);
    if (prereqs.length === 0) return dependsOnBase ? 2 : 0.5;

    let metOrActive = 0;
    for (const p of prereqs) {
      const pProg = profile.skills[p.id];
      if (
        p.id === baseSkillId ||
        isSkillMastered(pProg) ||
        (pProg && (pProg.attempts > 0 || pProg.mastery > 0))
      ) {
        metOrActive++;
      }
    }
    if (metOrActive === 0) return -1;
    return (dependsOnBase ? 2 : 0) + metOrActive / prereqs.length;
  };

  // 1. Prefer unmastered skills exactly one tier ahead whose prerequisites are active/unlocked
  const oneTierAhead = domainSkills
    .filter(
      (s) =>
        s.tier === nextTier &&
        s.id !== baseSkillId &&
        s.id !== lastSkillId &&
        !isSkillMastered(profile.skills[s.id])
    )
    .map((s) => ({ skill: s, score: scoreCandidate(s) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.skill.col - b.skill.col);

  if (oneTierAhead.length > 0) {
    return oneTierAhead[0].skill.id;
  }

  // 2. Fallback: lowest higher-tier unmastered skill with at least one active/mastered prerequisite
  const higherTier = domainSkills
    .filter(
      (s) =>
        s.tier > baseNode.tier &&
        s.id !== baseSkillId &&
        s.id !== lastSkillId &&
        !isSkillMastered(profile.skills[s.id])
    )
    .map((s) => ({ skill: s, score: scoreCandidate(s) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => a.skill.tier - b.skill.tier || b.score - a.score);

  return higherTier[0]?.skill.id ?? null;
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

  const cleanStreak = ctx.consecutiveCleanSolves ?? 0;

  // 2.5. Anti-Boredom Stretch Frontier Challenge:
  // Every 3rd clean solve on a streak (consecutiveCleanSolves >= 3 && stepIndex % 3 === 2),
  // inject a next-tier skill from the DAG so bright learners constantly taste exciting material!
  if (cleanStreak >= 3 && ctx.stepIndex % 3 === 2) {
    const anchorDomain =
      ctx.domainFilter === 'all'
        ? (activeFocus ? SKILL_MAP[activeFocus]?.domain : undefined) ??
          (ctx.recentSkillIds.length > 0
            ? SKILL_MAP[ctx.recentSkillIds[ctx.recentSkillIds.length - 1]]?.domain
            : undefined) ??
          'reading'
        : ctx.domainFilter;
    const anchorSkillId = activeFocus ?? pickNextBestSkill(profile, anchorDomain, nowMs);
    const stretchId = pickStretchSkill(profile, ctx.domainFilter, anchorSkillId, ctx.recentSkillIds);
    if (stretchId) {
      return {
        item: {
          id: `flow-str-${stretchId}-${ctx.stepIndex}-${Math.random().toString(36).slice(2, 5)}`,
          skillId: stretchId,
          role: 'stretch',
          scaffoldLevel: 1,
          difficulty: 2,
          preferredModality: pickModalityForSkill(stretchId, profile, ctx.recentModalities),
        },
        nextFocusSkillId: activeFocus,
      };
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

  // Dynamic Anti-Boredom Escalation:
  // When breezing through (2+ consecutive clean solves), jump straight to difficulty 3,
  // scaffoldLevel 0 (zero crutches), and the skill's most generative modality!
  const isEscalated = cleanStreak >= 2;
  const scaffoldLevel = isEscalated ? 0 : getRecommendedScaffoldLevel(prog);
  const difficulty = isEscalated ? 3 : getRecommendedDifficulty(prog);
  const preferredModality = isEscalated
    ? pickEscalatedModality(targetId, profile, ctx.recentModalities)
    : pickModalityForSkill(targetId, profile, ctx.recentModalities);

  return {
    item: {
      id: `flow-tgt-${targetId}-${ctx.stepIndex}-${Math.random().toString(36).slice(2, 5)}`,
      skillId: targetId,
      role: 'target',
      scaffoldLevel,
      difficulty,
      preferredModality,
      confusionContrast: recentConfusion
        ? { expected: recentConfusion.expected, distractor: recentConfusion.chosen }
        : undefined,
    },
    nextFocusSkillId: activeFocus,
  };
}
