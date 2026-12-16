import { getAncestorWeights, SKILL_MAP } from './curriculum';
import type {
  ConfusionRecord,
  FireCreditEvent,
  LearnerProfile,
  Modality,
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
    fluentStreak: 0,
    effortlessStreak: 0,
    demonstratedModalities: [],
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
    confusions: [],
    recentSessions: [],
    totalStars: 0,
    soundEnabled: true,
    voiceEnabled: true,
    pinnedNextSkillId: null,
    parentGateMathLock: false,
    recentlyMasteredIds: [],
    challengeBias: 0,
  };
}

/**
 * Exponential forgetting curve: R(t) = 2^(-t / S)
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

  const prereqsMet = node.prerequisites.every((p) => isSkillMastered(profile.skills[p.id]));
  if (!prereqsMet) {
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
  /** Number of wrong taps before finding the right answer in error-correcting mode */
  mistakesBeforeSolve?: number;
  /** Modality used (recognize / write / blend / build / manipulate) */
  modality?: Modality;
  /** Optional confusion pair if learner tapped a specific wrong option */
  confusion?: { expected: string; chosen: string };
  /** Optional target expected item to narrow confusion decay on clean solves */
  expected?: string;
}

export interface AttemptResult {
  profile: LearnerProfile;
  previousMastery: number;
  newMastery: number;
  newlyMastered: boolean;
  fastTracked: boolean;
  wasSpamGuess: boolean;
  fireEvents: FireCreditEvent[];
  weakestPrereqForRemediation: string | null;
}

/**
 * Records a learner's attempt with:
 * 1. Anti-Guessing protection (mistakesBeforeSolve > 0 or rapid spam-taps < 650ms withhold mastery!)
 * 2. Fast-Track Validation (2 consecutive clean, fluent first-try solves on Tier 1-2 or 3 on Tier 3+
 *    immediately validates mastery so a kid who already knows letters/numbers/addition flies ahead!)
 * 3. Confusion-Pair Memory (records exact mix-ups like K vs P or tuli vs tuuli)
 * 4. FIRe (Fractional Implicit Repetition) down prerequisite edges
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
      fastTracked: false,
      wasSpamGuess: false,
      fireEvents: [],
      weakestPrereqForRemediation: null,
    };
  }

  const prev = profile.skills[skillId] ?? createEmptySkillProgress(skillId, nowMs);
  const previousMastery = prev.mastery;
  const retrievabilityBefore = computeRetrievability(prev, nowMs);

  const mistakes = outcome.mistakesBeforeSolve ?? 0;
  const cleanFirstTry = outcome.correct && mistakes === 0 && !outcome.usedHint;
  // Detect random mashing: solved after multiple errors in < 1.2s, or single-tap in < 450ms
  const wasSpamGuess =
    (mistakes >= 2 && outcome.responseMs < 2200) ||
    (outcome.correct && outcome.responseMs < 420 && outcome.modality === 'recognize');

  const nextSkills: Record<string, SkillProgress> = { ...profile.skills };
  const fireEvents: FireCreditEvent[] = [];

  // Record confusion pair if provided, OR decay recorded confusions on clean first-try solve
  let nextConfusions: ConfusionRecord[] = [...(profile.confusions ?? [])];
  if (outcome.confusion && outcome.confusion.expected !== outcome.confusion.chosen) {
    const idx = nextConfusions.findIndex(
      (c) =>
        c.skillId === skillId &&
        c.expected === outcome.confusion!.expected &&
        c.chosen === outcome.confusion!.chosen
    );
    if (idx >= 0) {
      nextConfusions[idx] = {
        ...nextConfusions[idx],
        count: nextConfusions[idx].count + 1,
        lastSeenAt: nowMs,
      };
    } else {
      nextConfusions.unshift({
        skillId,
        expected: outcome.confusion.expected,
        chosen: outcome.confusion.chosen,
        count: 1,
        lastSeenAt: nowMs,
      });
    }
    nextConfusions = nextConfusions.slice(0, 60);
  } else if (cleanFirstTry && !wasSpamGuess && nextConfusions.length > 0) {
    nextConfusions = nextConfusions
      .map((c) => {
        if (c.skillId !== skillId) return c;
        if (outcome.expected && c.expected !== outcome.expected) return c;
        return { ...c, count: c.count - 1 };
      })
      .filter((c) => c.count > 0);
  }

  const baseGain = 1 / Math.max(3, node.masteryTarget);
  const scaffoldFactor = outcome.scaffoldLevel === 2 ? 0.72 : outcome.usedHint ? 0.65 : 1.0;

  let newMastery = prev.mastery;
  let newStability = prev.stabilityDays;
  let newStreak = prev.streak;
  let newFluentStreak = prev.fluentStreak ?? 0;
  let newEffortlessStreak = prev.effortlessStreak ?? 0;
  let fastTracked = false;

  const demonstrated = new Set<Modality>(prev.demonstratedModalities ?? []);

  if (outcome.correct && mistakes === 0 && !wasSpamGuess) {
    newStreak = prev.streak + 1;
    if (outcome.modality) demonstrated.add(outcome.modality);

    // Genuine fluent solve (thoughtful & accurate: up to 16s for write/build, 9.5s otherwise)
    const fluentMaxMs =
      outcome.modality === 'write' || outcome.modality === 'build' ? 16000 : 9500;
    const isFluent =
      cleanFirstTry && outcome.responseMs >= 650 && outcome.responseMs <= fluentMaxMs;
    newFluentStreak = isFluent ? newFluentStreak + 1 : 0;

    // Effortless first-try solve (<= 6.5s, zero mistakes, no hint, not spam)
    const isEffortless = cleanFirstTry && outcome.responseMs <= 6500;
    newEffortlessStreak = isEffortless ? newEffortlessStreak + 1 : 0;

    // Generative modalities (writing, building, blending) give stronger mastery signal than tapping!
    const modalityBonus =
      outcome.modality === 'write' || outcome.modality === 'build' ? 1.25 : 1.0;

    const gain = baseGain * scaffoldFactor * modalityBonus + (isFluent ? 0.06 : 0);
    newMastery = Math.min(1, prev.mastery + gain);

    // FAST-TRACK VALIDATION:
    // If she already knows a foundational skill (Tier 1-2: 2 clean fluent or effortless solves in a row;
    // Tier 3+: 3 clean fluent solves in a row), validate mastery right away instead of boring drilling!
    const fastTrackThreshold = node.tier <= 2 ? 2 : 3;
    const effortlessFastTrack = node.tier <= 2 && newEffortlessStreak >= 2;
    if (
      (newFluentStreak >= fastTrackThreshold || effortlessFastTrack) &&
      newMastery < MASTERY_THRESHOLD
    ) {
      newMastery = 0.9;
      fastTracked = true;
    }

    const spacingMultiplier =
      prev.mastery >= MASTERY_THRESHOLD
        ? 1.55 + (1 - retrievabilityBefore) * 1.4
        : fastTracked
          ? 2.2
          : 1.3;
    newStability = Math.min(180, Math.max(1, prev.stabilityDays * spacingMultiplier));
  } else if (outcome.correct && (mistakes > 0 || wasSpamGuess)) {
    // Error-corrected or suspected spam tap:
    // She gets to move on cleanly after finding the real answer,
    // BUT no mastery inflation from guessing!
    newStreak = 0;
    newFluentStreak = 0;
    newEffortlessStreak = 0;
    newMastery = prev.mastery; // Hold steady — no reward hacking!
    newStability = Math.max(0.8, prev.stabilityDays * 0.85);
  } else {
    // Explicit miss
    newStreak = 0;
    newFluentStreak = 0;
    newEffortlessStreak = 0;
    const penalty = prev.mastery >= MASTERY_THRESHOLD ? 0.08 : 0.05;
    newMastery = Math.max(0.05, prev.mastery - penalty);
    newStability = Math.max(0.8, prev.stabilityDays * 0.6);
  }

  const nextAvgMs =
    prev.attempts === 0
      ? outcome.responseMs
      : Math.round(prev.avgResponseMs * 0.7 + outcome.responseMs * 0.3);

  const newlyMastered =
    previousMastery < MASTERY_THRESHOLD && newMastery >= MASTERY_THRESHOLD;

  nextSkills[skillId] = {
    ...prev,
    mastery: Number(newMastery.toFixed(3)),
    stabilityDays: Number(newStability.toFixed(2)),
    lastReviewedAt: nowMs,
    attempts: prev.attempts + 1,
    corrects: prev.corrects + (cleanFirstTry && !wasSpamGuess ? 1 : 0),
    streak: newStreak,
    fluentStreak: newFluentStreak,
    effortlessStreak: newEffortlessStreak,
    demonstratedModalities: Array.from(demonstrated),
    avgResponseMs: nextAvgMs,
    inferredFromDiagnostic: false,
    fastTracked: prev.fastTracked || fastTracked,
    masteredAt: newlyMastered ? nowMs : prev.masteredAt,
  };

  // --- FIRe (Fractional Implicit Repetition) Propagation ---
  if (cleanFirstTry && !wasSpamGuess) {
    const ancestors = getAncestorWeights(skillId, 0.12);
    for (const [ancestorId, weight] of ancestors.entries()) {
      const ancPrev = nextSkills[ancestorId];
      if (!ancPrev || ancPrev.mastery < 0.3) continue;

      const wasDue = isSkillDue(ancPrev, nowMs);
      const elapsedMs = Math.max(0, nowMs - ancPrev.lastReviewedAt);
      const refreshFraction = Math.min(1, weight * 1.6);
      const nextLastReviewed = ancPrev.lastReviewedAt + elapsedMs * refreshFraction;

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
  let weakestPrereqForRemediation: string | null = null;
  if ((!outcome.correct || mistakes >= 2) && node.prerequisites.length > 0) {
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

  let nextRecentlyMastered = profile.recentlyMasteredIds ?? [];
  let nextPinnedSkillId = profile.pinnedNextSkillId;
  if (newlyMastered) {
    nextRecentlyMastered = [
      ...nextRecentlyMastered.filter((id) => id !== skillId),
      skillId,
    ].slice(-5);
    if (nextPinnedSkillId === skillId) {
      nextPinnedSkillId = null;
    }
  }

  const updatedProfile: LearnerProfile = {
    ...profile,
    skills: nextSkills,
    confusions: nextConfusions,
    fireLog: [...fireEvents, ...profile.fireLog].slice(0, 80),
    totalStars:
      profile.totalStars +
      (cleanFirstTry && !wasSpamGuess ? (newlyMastered ? 5 : 1) : 0),
    recentlyMasteredIds: nextRecentlyMastered,
    pinnedNextSkillId: nextPinnedSkillId,
  };

  return {
    profile: updatedProfile,
    previousMastery,
    newMastery,
    newlyMastered,
    fastTracked,
    wasSpamGuess,
    fireEvents,
    weakestPrereqForRemediation,
  };
}

export function getRecommendedScaffoldLevel(
  progress: SkillProgress | undefined,
  bias: -1 | 0 | 1 = 0
): ScaffoldLevel {
  let base: ScaffoldLevel = 2;
  if (!progress) {
    base = 2;
  } else if (progress.attempts === 0) {
    base = progress.inferredFromDiagnostic && progress.mastery >= 0.72 ? 0 : 2;
  } else if (progress.streak === 0) {
    base = 2;
  } else if (progress.streak >= 2 || progress.mastery >= 0.72) {
    base = 0;
  } else if (progress.streak >= 1) {
    base = 1;
  }

  if (bias === 1) return Math.max(0, base - 1) as ScaffoldLevel;
  if (bias === -1) return Math.min(2, base + 1) as ScaffoldLevel;
  return base;
}

export function getRecommendedDifficulty(
  progress: SkillProgress | undefined,
  bias: -1 | 0 | 1 = 0
): 1 | 2 | 3 {
  let base: 1 | 2 | 3 = 1;
  if (!progress) {
    base = 1;
  } else if (progress.streak >= 2 || progress.mastery >= 0.65) {
    base = 3;
  } else if (progress.streak >= 1 || progress.mastery >= 0.25) {
    base = 2;
  }

  if (bias === 1) return Math.min(3, base + 1) as 1 | 2 | 3;
  if (bias === -1) return Math.max(1, base - 1) as 1 | 2 | 3;
  return base;
}

/**
 * Edge-of-Chaos Criticality Controller (~75–85% mastery zone):
 * - Last 4+ solves 100% clean (>= 4 clean in a row) -> +1 (push complexity UP!)
 * - Recent accuracy < 60% (e.g. 2+ struggles in the last 4 solves) -> -1 (add supportive scaffolding)
 * - Otherwise -> 0 (sweet spot)
 */
export function computeCriticalityAdjustment(recentCleanFlags: boolean[]): -1 | 0 | 1 {
  if (recentCleanFlags.length === 0) return 0;

  const recentWindow = recentCleanFlags.slice(-4);

  // 4+ consecutive clean solves -> learner is cruising at 100%, push complexity up
  if (recentWindow.length >= 4 && recentWindow.every(Boolean)) {
    return 1;
  }

  // Recent accuracy < 60% (at least 2 struggles in the recent window) -> lower pressure & scaffold
  const cleanCount = recentWindow.filter(Boolean).length;
  const struggleCount = recentWindow.length - cleanCount;
  const accuracy = cleanCount / recentWindow.length;
  if (recentWindow.length >= 2 && struggleCount >= 2 && accuracy < 0.6) {
    return -1;
  }

  return 0;
}
