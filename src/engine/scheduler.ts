import {
  getAllAncestors,
  getAllDescendants,
  getSkillsByDomain,
  SKILL_MAP,
  SKILLS,
} from './curriculum';
import {
  computeRetrievability,
  createEmptySkillProgress,
  getEffectiveNow,
  getRecommendedDifficulty,
  getRecommendedScaffoldLevel,
  getSkillStatus,
  isSkillDue,
  isSkillMastered,
} from './fireEngine';
import type {
  DiagnosticState,
  Domain,
  DomainFilter,
  LearnerProfile,
  QuestItem,
  QuestSession,
} from './types';

/**
 * Selects due reviews using FIRe compression:
 * higher-tier due skills are prioritized because practicing them implicitly
 * knocks out underlying due prerequisites "like dominoes".
 */
export function getFireCompressedDueSkills(
  profile: LearnerProfile,
  domain: Domain | 'all',
  nowMs = getEffectiveNow(profile)
): string[] {
  const pool = domain === 'all' ? SKILLS : getSkillsByDomain(domain);
  const due = pool.filter((s) => isSkillDue(profile.skills[s.id], nowMs));

  // Sort highest tier first, then lowest retrievability
  due.sort((a, b) => {
    if (b.tier !== a.tier) return b.tier - a.tier;
    return (
      computeRetrievability(profile.skills[a.id], nowMs) -
      computeRetrievability(profile.skills[b.id], nowMs)
    );
  });

  // Compress: once we pick a high-tier skill, its ancestors are covered implicitly
  const selected: string[] = [];
  const covered = new Set<string>();

  for (const skill of due) {
    if (covered.has(skill.id)) continue;
    selected.push(skill.id);
    covered.add(skill.id);
    for (const anc of getAllAncestors(skill.id)) {
      covered.add(anc);
    }
  }

  return selected;
}

/**
 * Finds the single best next skill in the learner's Zone of Proximal Development (ZPD).
 * Priority:
 * 1. Urgent FIRe-compressed due review (if >= 2 skills are due or retrievability < 0.65)
 * 2. Active 'learning' skill closest to mastery (builds momentum & closes loops)
 * 3. Lowest-tier 'frontier' skill (expands the knowledge frontier cleanly)
 * 4. Any due review or highest mastered skill for fluency maintenance
 */
export function pickNextBestSkill(
  profile: LearnerProfile,
  domain: Domain | 'all' = 'all',
  nowMs = getEffectiveNow(profile)
): string {
  const pool = domain === 'all' ? SKILLS : getSkillsByDomain(domain);

  const dueCompressed = getFireCompressedDueSkills(profile, domain, nowMs);
  if (dueCompressed.length > 0) {
    const mostUrgentR = computeRetrievability(profile.skills[dueCompressed[0]], nowMs);
    if (dueCompressed.length >= 2 || mostUrgentR < 0.65) {
      return dueCompressed[0];
    }
  }

  // Active learning skills
  const learning = pool.filter((s) => getSkillStatus(s.id, profile, nowMs) === 'learning');
  if (learning.length > 0) {
    learning.sort((a, b) => {
      const mA = profile.skills[a.id]?.mastery ?? 0;
      const mB = profile.skills[b.id]?.mastery ?? 0;
      return mB - mA; // Finish closest-to-mastery skill first
    });
    return learning[0].id;
  }

  // Frontier skills (ready to learn, lowest tier first)
  const frontier = pool.filter((s) => getSkillStatus(s.id, profile, nowMs) === 'frontier');
  if (frontier.length > 0) {
    frontier.sort((a, b) => a.tier - b.tier || a.col - b.col);
    return frontier[0].id;
  }

  if (dueCompressed.length > 0) {
    return dueCompressed[0];
  }

  // Fallback: highest tier skill in domain
  return pool[pool.length - 1]?.id ?? SKILLS[0].id;
}

export interface ChildFrontierStone {
  skillId: string;
  role: 'recommended' | 'frontier' | 'review';
  mastery: number;
  isPinned: boolean;
}

/**
 * Selects up to `maxStones` luminous stepping stones for ChildHomeView:
 * - Stone 1: Adult-pinned skill (if matching domainFilter) or pickNextBestSkill() as 'recommended'
 * - Stones 2..maxStones: Adjacent open learning/frontier/due skills (preferring active frontier over due,
 *   balancing math & reading in 'all' mode) with zero duplicates and zero locked clutter.
 */
export function getChildFrontierStones(
  profile: LearnerProfile,
  domainFilter: DomainFilter,
  nowMs = getEffectiveNow(profile),
  maxStones = 3
): ChildFrontierStone[] {
  if (maxStones <= 0) return [];

  const stones: ChildFrontierStone[] = [];
  const used = new Set<string>();

  const pinnedId = profile.pinnedNextSkillId ?? null;
  const pinnedNode = pinnedId ? SKILL_MAP[pinnedId] : undefined;
  const pinnedMatchesDomain =
    Boolean(pinnedNode) &&
    (domainFilter === 'all' || pinnedNode!.domain === domainFilter);

  if (pinnedId && pinnedMatchesDomain) {
    stones.push({
      skillId: pinnedId,
      role: 'recommended',
      mastery: profile.skills[pinnedId]?.mastery ?? 0,
      isPinned: true,
    });
    used.add(pinnedId);
  } else {
    const primaryId = pickNextBestSkill(profile, domainFilter, nowMs);
    stones.push({
      skillId: primaryId,
      role: 'recommended',
      mastery: profile.skills[primaryId]?.mastery ?? 0,
      isPinned: false,
    });
    used.add(primaryId);
  }

  const pickNextOpenCandidate = (filter: DomainFilter): ChildFrontierStone | null => {
    const pool = filter === 'all' ? SKILLS : getSkillsByDomain(filter);

    const learning = pool
      .filter((s) => !used.has(s.id) && getSkillStatus(s.id, profile, nowMs) === 'learning')
      .sort((a, b) => {
        const mDiff = (profile.skills[b.id]?.mastery ?? 0) - (profile.skills[a.id]?.mastery ?? 0);
        if (mDiff !== 0) return mDiff;
        return a.tier - b.tier || a.col - b.col;
      });
    if (learning.length > 0) {
      const s = learning[0];
      return {
        skillId: s.id,
        role: 'frontier',
        mastery: profile.skills[s.id]?.mastery ?? 0,
        isPinned: false,
      };
    }

    const frontier = pool
      .filter((s) => !used.has(s.id) && getSkillStatus(s.id, profile, nowMs) === 'frontier')
      .sort((a, b) => a.tier - b.tier || a.col - b.col);
    if (frontier.length > 0) {
      const s = frontier[0];
      return {
        skillId: s.id,
        role: 'frontier',
        mastery: profile.skills[s.id]?.mastery ?? 0,
        isPinned: false,
      };
    }

    const due = getFireCompressedDueSkills(profile, filter, nowMs).filter((id) => !used.has(id));
    if (due.length > 0) {
      const id = due[0];
      return {
        skillId: id,
        role: 'review',
        mastery: profile.skills[id]?.mastery ?? 0,
        isPinned: false,
      };
    }

    return null;
  };

  while (stones.length < maxStones) {
    let candidate: ChildFrontierStone | null = null;
    if (domainFilter === 'all') {
      let mathCount = 0;
      let readingCount = 0;
      for (const st of stones) {
        const dom = SKILL_MAP[st.skillId]?.domain;
        if (dom === 'math') mathCount++;
        else if (dom === 'reading') readingCount++;
      }
      const preferredDomain: DomainFilter =
        mathCount < readingCount
          ? 'math'
          : readingCount < mathCount
            ? 'reading'
            : 'all';
      candidate =
        pickNextOpenCandidate(preferredDomain) ??
        (preferredDomain !== 'all' ? pickNextOpenCandidate('all') : null);
    } else {
      candidate = pickNextOpenCandidate(domainFilter);
    }

    if (!candidate) break;
    stones.push(candidate);
    used.add(candidate.skillId);
  }

  return stones;
}

/**
 * Composes an interleaved 6-item Quest Session around a primary skill:
 * - 4 items on the primary skill (progressive scaffolding fade)
 * - 1–2 interleaved items from FIRe-compressed due reviews or recently mastered skills
 */
export function composeQuestSession(
  profile: LearnerProfile,
  targetSkillId?: string,
  domainFilter: Domain | 'all' = 'all',
  nowMs = getEffectiveNow(profile)
): QuestSession {
  const primarySkillId = targetSkillId ?? pickNextBestSkill(profile, domainFilter, nowMs);
  const primaryNode = SKILL_MAP[primarySkillId] ?? SKILLS[0];
  const domain = primaryNode.domain;

  const primaryProg = profile.skills[primarySkillId];
  const baseScaffold = getRecommendedScaffoldLevel(primaryProg);
  const baseDiff = getRecommendedDifficulty(primaryProg);

  // Pick up to 2 interleaving candidates (prefer FIRe-compressed due skills, else mastered skills)
  const dueSkills = getFireCompressedDueSkills(profile, domain, nowMs).filter(
    (id) => id !== primarySkillId
  );
  const masteredOthers = getSkillsByDomain(domain)
    .filter((s) => s.id !== primarySkillId && isSkillMastered(profile.skills[s.id]))
    .sort(
      (a, b) =>
        computeRetrievability(profile.skills[a.id], nowMs) -
        computeRetrievability(profile.skills[b.id], nowMs)
    )
    .map((s) => s.id);

  const interleavePool: Array<{ id: string; role: 'review' | 'interleave' }> = [];
  for (const id of dueSkills.slice(0, 2)) {
    interleavePool.push({ id, role: 'review' });
  }
  if (interleavePool.length < 2) {
    for (const id of masteredOthers) {
      if (!interleavePool.some((x) => x.id === id)) {
        interleavePool.push({ id, role: 'interleave' });
      }
      if (interleavePool.length >= 2) break;
    }
  }

  const makeTargetItem = (index: number): QuestItem => {
    // Worked-example fading within a single session:
    // item 0 uses baseScaffold, later items gently fade scaffold down toward 0
    const fadedScaffold = Math.max(0, baseScaffold - (index >= 2 ? 1 : 0)) as 0 | 1 | 2;
    const stepDiff = Math.min(3, baseDiff + (index >= 3 ? 1 : 0)) as 1 | 2 | 3;
    return {
      id: `q-${primarySkillId}-t${index}-${Math.random().toString(36).slice(2, 6)}`,
      skillId: primarySkillId,
      role: 'target',
      scaffoldLevel: fadedScaffold,
      difficulty: stepDiff,
    };
  };

  const makeInterleaveItem = (
    pick: { id: string; role: 'review' | 'interleave' },
    index: number
  ): QuestItem => {
    const p = profile.skills[pick.id];
    return {
      id: `q-${pick.id}-i${index}-${Math.random().toString(36).slice(2, 6)}`,
      skillId: pick.id,
      role: pick.role,
      scaffoldLevel: getRecommendedScaffoldLevel(p),
      difficulty: getRecommendedDifficulty(p),
    };
  };

  // Interleaved sequence: [Target, Target, Interleave1, Target, Interleave2, Target]
  const items: QuestItem[] = [makeTargetItem(0), makeTargetItem(1)];
  if (interleavePool[0]) {
    items.push(makeInterleaveItem(interleavePool[0], 0));
  } else {
    items.push(makeTargetItem(2));
  }
  items.push(makeTargetItem(2));
  if (interleavePool[1]) {
    items.push(makeInterleaveItem(interleavePool[1], 1));
  } else {
    items.push(makeTargetItem(3));
  }
  items.push(makeTargetItem(3));

  return {
    id: `session-${Date.now()}`,
    primarySkillId,
    domain,
    title: primaryNode.title,
    items,
  };
}

// =========================================================================
// ADAPTIVE PLACEMENT DIAGNOSTIC (Ageless Knowledge Frontier Discovery)
// =========================================================================

/**
 * Picks the next most informative skill to probe in a domain DAG.
 * Chooses the undecided skill whose ancestors + descendants best split the remaining
 * undecided set in half (binary search on a partial order / DAG!).
 */
function pickNextDiagnosticSkill(
  domain: Domain,
  confirmedMastered: Set<string>,
  confirmedNotMastered: Set<string>,
  testedIds: Set<string>
): string | null {
  const domainSkills = getSkillsByDomain(domain);
  const undecided = domainSkills.filter(
    (s) =>
      !confirmedMastered.has(s.id) &&
      !confirmedNotMastered.has(s.id) &&
      !testedIds.has(s.id)
  );

  if (undecided.length === 0) return null;

  const undecidedSet = new Set(undecided.map((s) => s.id));
  let bestSkillId = undecided[0].id;
  let bestScore = -1;

  for (const s of undecided) {
    // If learner gets s RIGHT -> s + all undecided ancestors are inferred mastered
    let rightGain = 1;
    for (const anc of getAllAncestors(s.id)) {
      if (undecidedSet.has(anc)) rightGain++;
    }
    // If learner gets s WRONG -> s + all undecided descendants are inferred not-mastered
    let wrongGain = 1;
    for (const desc of getAllDescendants(s.id)) {
      if (undecidedSet.has(desc)) wrongGain++;
    }
    // Maximize worst-case information gain (minimax split), tiebreak by total reach
    const score = Math.min(rightGain, wrongGain) * 10 + (rightGain + wrongGain);
    if (score > bestScore) {
      bestScore = score;
      bestSkillId = s.id;
    }
  }

  return bestSkillId;
}

export function startDiagnostic(domain: Domain): DiagnosticState {
  const firstSkill = pickNextDiagnosticSkill(domain, new Set(), new Set(), new Set());
  return {
    domain,
    testedIds: [],
    confirmedMastered: [],
    confirmedNotMastered: [],
    currentSkillId: firstSkill,
    history: [],
    done: firstSkill === null,
  };
}

export function advanceDiagnostic(
  state: DiagnosticState,
  correct: boolean,
  maxQuestions = 7
): DiagnosticState {
  if (state.done || !state.currentSkillId) return state;

  const skillId = state.currentSkillId;
  const tested = new Set([...state.testedIds, skillId]);
  const mastered = new Set(state.confirmedMastered);
  const notMastered = new Set(state.confirmedNotMastered);

  if (correct) {
    mastered.add(skillId);
    for (const anc of getAllAncestors(skillId)) {
      if (!notMastered.has(anc)) mastered.add(anc);
    }
  } else {
    notMastered.add(skillId);
    for (const desc of getAllDescendants(skillId)) {
      if (!mastered.has(desc)) notMastered.add(desc);
    }
  }

  const history = [...state.history, { skillId, correct }];
  const reachedCap = history.length >= maxQuestions;
  const nextSkillId = reachedCap
    ? null
    : pickNextDiagnosticSkill(state.domain, mastered, notMastered, tested);

  return {
    domain: state.domain,
    testedIds: Array.from(tested),
    confirmedMastered: Array.from(mastered),
    confirmedNotMastered: Array.from(notMastered),
    currentSkillId: nextSkillId,
    history,
    done: nextSkillId === null,
  };
}

/**
 * Applies diagnostic results onto the learner's skill tree so they immediately
 * land at their exact Knowledge Frontier without wasting time on known basics.
 */
export function applyDiagnosticToProfile(
  profile: LearnerProfile,
  diag: DiagnosticState,
  nowMs = getEffectiveNow(profile)
): LearnerProfile {
  const nextSkills = { ...profile.skills };

  for (const id of diag.confirmedMastered) {
    const existing = nextSkills[id] ?? createEmptySkillProgress(id, nowMs);
    const directlyTested = diag.history.some((h) => h.skillId === id && h.correct);
    nextSkills[id] = {
      ...existing,
      mastery: Math.max(existing.mastery, directlyTested ? 0.92 : 0.88),
      // Moderate initial stability so spaced repetition naturally verifies inferred skills over time
      stabilityDays: Math.max(existing.stabilityDays, directlyTested ? 6 : 4),
      lastReviewedAt: nowMs,
      inferredFromDiagnostic: !directlyTested,
    };
  }

  return {
    ...profile,
    skills: nextSkills,
  };
}
