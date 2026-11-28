import { getAncestorWeights, SKILL_MAP } from './curriculum';
import type {
  FireCreditEvent,
  LearnerProfile,
  ScaffoldLevel,
  SkillProgress,
  SkillStatus,
} from './types';

export const MASTERY_THRESHOLD = 0.85;
export const DUE_RETRIEVABILITY_THRESHOLD = 0.78;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getEffectiveNow(profile: LearnerProfile, realNowMs = Date.now()): number {
  return realNowMs + profile.simulatedDaysOffset * DAY_MS;
}

export function createEmptySkillProgress(skillId: string, nowMs: number): SkillProgress {
  return {
    skillId,
    mastery: 0,
    stabilityDays: 1,
    lastReviewedAt: nowMs,
    attempts: 0,
    corrects: 0,
    streak: 0,
    implicitCredit: 0,
    avgResponseMs: 0,
  };
}

export function createLearnerProfile(
  name: string,
  avatar = '🦊',
  nowMs = Date.now()
): LearnerProfile {
  return {
    id: `learner-${Math.random().toString(36).slice(2, 9)}`,
    name,
    avatar,
    createdAt: nowMs,
    simulatedDaysOffset: 0,
    skills: {},
    fireLog: [],
    recentSessions: [],
    totalStars: 0,
    soundEnabled: true,
    voiceEnabled: true,
  };
}

/**
 * Exponential forgetting curve: R(t) = 2^(-t / S)
 * where t = elapsed days since last review and S = stability half-life in days.
 */
export function computeRetrievability(
  progress: SkillProgress | undefined,
  nowMs: number
): number {
  if (!progress || (progress.attempts === 0 && !progress.inferredFromDiagnostic)) {
    return 0;
  }
  const elapsedDays = Math.max(0, (nowMs - progress.lastReviewedAt) / DAY_MS);
  const stability = Math.max(0.5, progress.stabilityDays);
  return Math.pow(2, -elapsedDays / stability);
}

/**
 * Effective strength combines mastery and current memory retrievability.
 */
export function isSkillMastered(progress: SkillProgress | undefined): boolean {
  return Boolean(progress && progress.mastery >= MASTERY_THRESHOLD);
}

export function isSkillDue(progress: SkillProgress | undefined, nowMs: number): boolean {
  if (!progress || progress.mastery < MASTERY_THRESHOLD) return false;
  return computeRetrievability(progress, nowMs) < DUE_RETRIEVABILITY_THRESHOLD;
}

export function getSkillStatus(
  skillId: string,
  profile: LearnerProfile,
  nowMs: number
): SkillStatus {
  const node = SKILL_MAP[skillId];
  if (!node) return 'locked';

  const prog = profile.skills[skillId];
  if (prog && prog.mastery >= MASTERY_THRESHOLD) {
    return isSkillDue(prog, nowMs) ? 'due' : 'mastered';
  }

  // Check if all direct prerequisites are mastered
  const prereqsMet = node.prerequisites.every((p) => isSkillMastered(profile.skills[p.id]));
  if (!prereqsMet) {
    // Even if a skill had some attempts (e.g. via exploration), keep unlocked if partially learned
    if (prog && prog.attempts > 0) return 'learning';
    return 'locked';
  }

  if (prog && prog.mastery > 0.05) {
    return 'learning';
  }
  return 'frontier';
}

export interface AttemptOutcome {
  correct: boolean;
  responseMs: number;
  scaffoldLevel: ScaffoldLevel;
  usedHint?: boolean;
}

export interface AttemptResult {
  profile: LearnerProfile;
  previousMastery: number;
  newMastery: number;
  newlyMastered: boolean;
  fireEvents: FireCreditEvent[];
  weakestPrereqForRemediation: string | null;
}

/**
 * Records a learner's attempt on a skill, updating mastery, memory stability,
 * and propagating FIRe (Fractional Implicit Repetition) down prerequisite edges.
 */
export function recordAttempt(
  profile: LearnerProfile,
  skillId: string,
  outcome: AttemptOutcome,
  nowMs = getEffectiveNow(profile)
): AttemptResult {
  const node = SKILL_MAP[skillId];
  if (!node) {
    return {
      profile,
      previousMastery: 0,
      newMastery: 0,
      newlyMastered: false,
      fireEvents: [],
      weakestPrereqForRemediation: null,
    };
  }

  const prev = profile.skills[skillId] ?? createEmptySkillProgress(skillId, nowMs);
  const previousMastery = prev.mastery;
  const retrievabilityBefore = computeRetrievability(prev, nowMs);

  const nextSkills: Record<string, SkillProgress> = { ...profile.skills };
  const fireEvents: FireCreditEvent[] = [];

  // Calculate mastery delta — never brutally punitive (no IXL "drop 20 points" rage spiral!)
  const baseGain = 1 / Math.max(3, node.masteryTarget);
  const scaffoldFactor = outcome.scaffoldLevel === 2 ? 0.65 : outcome.usedHint ? 0.72 : 1.0;
  const fluencyBonus = outcome.correct && outcome.responseMs < 7500 ? 0.04 : 0;

  let newMastery: number;
  let newStability = prev.stabilityDays;
  let newStreak: number;

  if (outcome.correct) {
    newStreak = prev.streak + 1;
    const gain = baseGain * scaffoldFactor + fluencyBonus;
    newMastery = Math.min(1, prev.mastery + gain);

    // Spacing effect: recalling when retrievability has dipped strengthens memory MORE
    const spacingMultiplier =
      prev.mastery >= MASTERY_THRESHOLD
        ? 1.55 + (1 - retrievabilityBefore) * 1.4
        : 1.25;
    newStability = Math.min(180, Math.max(1, prev.stabilityDays * spacingMultiplier));
  } else {
    newStreak = 0;
    // Gentle dip: keeps confidence intact while ensuring real mastery before advancing
    const penalty = prev.mastery >= MASTERY_THRESHOLD ? 0.08 : 0.06;
    newMastery = Math.max(0.05, prev.mastery - penalty);
    // Shorten stability so the skill returns sooner for spaced reinforcement
    newStability = Math.max(0.8, prev.stabilityDays * 0.6);
  }

  const nextAvgMs =
    prev.attempts === 0
      ? outcome.responseMs
      : Math.round(prev.avgResponseMs * 0.7 + outcome.responseMs * 0.3);

  nextSkills[skillId] = {
    ...prev,
    mastery: Number(newMastery.toFixed(3)),
    stabilityDays: Number(newStability.toFixed(2)),
    lastReviewedAt: nowMs,
    attempts: prev.attempts + 1,
    corrects: prev.corrects + (outcome.correct ? 1 : 0),
    streak: newStreak,
    avgResponseMs: nextAvgMs,
    inferredFromDiagnostic: false,
  };

  // --- FIRe (Fractional Implicit Repetition) Propagation ---
  if (outcome.correct && !outcome.usedHint) {
    const ancestors = getAncestorWeights(skillId, 0.12);
    for (const [ancestorId, weight] of ancestors.entries()) {
      const ancPrev = nextSkills[ancestorId];
      if (!ancPrev || ancPrev.mastery < 0.3) continue;

      const wasDue = isSkillDue(ancPrev, nowMs);
      const elapsedMs = Math.max(0, nowMs - ancPrev.lastReviewedAt);
      // Slide lastReviewedAt forward proportionally to FIRe weight (full refresh if weight >= 0.5)
      const refreshFraction = Math.min(1, weight * 1.6);
      const nextLastReviewed = ancPrev.lastReviewedAt + elapsedMs * refreshFraction;

      // Also extend stability fractionally when implicit review catches a decaying skill
      const ancR = computeRetrievability(ancPrev, nowMs);
      const stabilityBoost = 1 + weight * (0.35 + (1 - ancR) * 0.5);
      const nextAncStability = Math.min(180, ancPrev.stabilityDays * stabilityBoost);

      const updatedAnc: SkillProgress = {
        ...ancPrev,
        lastReviewedAt: Math.round(nextLastReviewed),
        stabilityDays: Number(nextAncStability.toFixed(2)),
        implicitCredit: Number((ancPrev.implicitCredit + weight).toFixed(2)),
      };
      nextSkills[ancestorId] = updatedAnc;

      const stillDue = isSkillDue(updatedAnc, nowMs);
      fireEvents.push({
        timestamp: nowMs,
        sourceSkillId: skillId,
        targetSkillId: ancestorId,
        credit: Number(weight.toFixed(2)),
        preventedExplicitReview: wasDue && !stillDue,
      });
    }
  }

  // --- Targeted Prerequisite Remediation Check ---
  // If learner misses on a skill, check if a direct prerequisite is rusty/due.
  let weakestPrereqForRemediation: string | null = null;
  if (!outcome.correct && node.prerequisites.length > 0) {
    let worstScore = Infinity;
    for (const prereq of node.prerequisites) {
      const pProg = nextSkills[prereq.id];
      const r = computeRetrievability(pProg, nowMs);
      const score = (pProg?.mastery ?? 0) * 0.6 + r * 0.4;
      if (score < 0.72 && score < worstScore) {
        worstScore = score;
        weakestPrereqForRemediation = prereq.id;
      }
    }
  }

  const newlyMastered =
    previousMastery < MASTERY_THRESHOLD && newMastery >= MASTERY_THRESHOLD;

  const updatedProfile: LearnerProfile = {
    ...profile,
    skills: nextSkills,
    fireLog: [...fireEvents, ...profile.fireLog].slice(0, 80),
    totalStars: profile.totalStars + (outcome.correct ? (newlyMastered ? 5 : 1) : 0),
  };

  return {
    profile: updatedProfile,
    previousMastery,
    newMastery,
    newlyMastered,
    fireEvents,
    weakestPrereqForRemediation,
  };
}

/**
 * Recommends scaffolding level based on worked-example fading science:
 * - New/unfamiliar skills start at level 2 (worked visual guide)
 * - Developing skills use level 1 (hint on demand)
 * - Near-mastered/mastered skills fade to level 0 (pure active recall)
 */
export function getRecommendedScaffoldLevel(
  progress: SkillProgress | undefined
): ScaffoldLevel {
  if (!progress || progress.attempts === 0) return 2;
  if (progress.mastery < 0.45 || progress.streak === 0) return 2;
  if (progress.mastery < 0.78) return 1;
  return 0;
}

export function getRecommendedDifficulty(
  progress: SkillProgress | undefined
): 1 | 2 | 3 {
  if (!progress || progress.mastery < 0.35) return 1;
  if (progress.mastery < 0.75) return 2;
  return 3;
}
