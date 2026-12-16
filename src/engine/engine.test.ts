import { describe, expect, it } from 'vitest';
import { getAllAncestors, getAncestorWeights, SKILL_MAP, SKILLS } from './curriculum';
import {
  computeCriticalityAdjustment,
  computeRetrievability,
  createLearnerProfile,
  getRecommendedDifficulty,
  getRecommendedScaffoldLevel,
  getSkillStatus,
  isSkillDue,
  isSkillMastered,
  recordAttempt,
} from './fireEngine';
import { pickNextFlowItem } from './flowEngine';
import {
  advanceDiagnostic,
  applyDiagnosticToProfile,
  composeQuestSession,
  getChildFrontierStones,
  getFireCompressedDueSkills,
  pickNextBestSkill,
  startDiagnostic,
} from './scheduler';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('Skill Tree DAG Integrity', () => {
  it('has valid prerequisite references and zero cycles', () => {
    for (const skill of SKILLS) {
      for (const prereq of skill.prerequisites) {
        expect(SKILL_MAP[prereq.id], `Missing prereq ${prereq.id} for ${skill.id}`).toBeDefined();
        expect(prereq.weight).toBeGreaterThan(0);
        expect(prereq.weight).toBeLessThanOrEqual(1);
      }
      const ancestors = getAllAncestors(skill.id);
      expect(ancestors.has(skill.id), `Cycle detected at ${skill.id}`).toBe(false);
    }
  });

  it('starts with root skills in the frontier and higher skills locked', () => {
    const now = 1_700_000_000_000;
    const profile = createLearnerProfile('Test', '🦊', now);

    expect(getSkillStatus('m-subitize', profile, now)).toBe('frontier');
    expect(getSkillStatus('m-count-10', profile, now)).toBe('frontier');
    expect(getSkillStatus('r-rhymes', profile, now)).toBe('frontier');
    expect(getSkillStatus('r-first-sound', profile, now)).toBe('frontier');

    expect(getSkillStatus('m-make-5', profile, now)).toBe('locked');
    expect(getSkillStatus('m-two-step-eq', profile, now)).toBe('locked');
    expect(getSkillStatus('r-cvc-blend', profile, now)).toBe('locked');
  });
});

describe('Mastery, Fast-Track Validation, Anti-Guessing & FIRe', () => {
  it('fast-tracks foundational skills after 2 clean fluent solves (validates what she already knows!)', () => {
    const now = 1_700_000_000_000;
    let profile = createLearnerProfile('Ada', '🦉', now);

    const r1 = recordAttempt(
      profile,
      'm-subitize',
      { correct: true, responseMs: 2200, scaffoldLevel: 2, modality: 'recognize' },
      now
    );
    expect(r1.newlyMastered).toBe(false);
    profile = r1.profile;

    const r2 = recordAttempt(
      profile,
      'm-subitize',
      { correct: true, responseMs: 2100, scaffoldLevel: 1, modality: 'write' },
      now + 3000
    );
    expect(r2.fastTracked).toBe(true);
    expect(r2.newlyMastered).toBe(true);
    expect(isSkillMastered(r2.profile.skills['m-subitize'])).toBe(true);
  });

  it('prevents reward-hacking: error-corrected guesses and spam taps award zero mastery', () => {
    const now = 1_700_000_000_000;
    let profile = createLearnerProfile('Masher', '🐼', now);

    // Rapid 250ms spam tap on recognize
    const spam = recordAttempt(
      profile,
      'r-rhymes',
      { correct: true, responseMs: 250, scaffoldLevel: 2, modality: 'recognize' },
      now
    );
    expect(spam.wasSpamGuess).toBe(true);
    expect(spam.newMastery).toBe(0);
    expect(spam.profile.totalStars).toBe(0);
    profile = spam.profile;

    // Eventually solved after 2 wrong taps (error-correcting) -> 0 mastery inflation
    const guessed = recordAttempt(
      profile,
      'r-rhymes',
      {
        correct: true,
        responseMs: 3500,
        scaffoldLevel: 2,
        mistakesBeforeSolve: 2,
        confusion: { expected: 'sukka', chosen: 'koira' },
      },
      now + 4000
    );
    expect(guessed.newMastery).toBe(0);
    expect(guessed.profile.confusions?.length).toBe(1);
    expect(guessed.profile.confusions?.[0].expected).toBe('sukka');
  });

  it('propagates FIRe implicit repetition down prerequisite edges and prevents redundant reviews', () => {
    const t0 = 1_700_000_000_000;
    let profile = createLearnerProfile('Leo', '🚀', t0);

    const chain = ['m-subitize', 'm-count-10', 'm-make-5', 'm-make-10', 'm-add-10', 'm-add-20'];
    for (const id of chain) {
      profile.skills[id] = {
        skillId: id,
        mastery: 0.92,
        stabilityDays: 2,
        lastReviewedAt: t0,
        attempts: 5,
        corrects: 5,
        streak: 5,
        fluentStreak: 3,
        implicitCredit: 0,
        avgResponseMs: 3500,
      };
    }

    const tLater = t0 + 3 * DAY_MS;
    expect(isSkillDue(profile.skills['m-make-10'], tLater)).toBe(true);
    expect(isSkillDue(profile.skills['m-add-20'], tLater)).toBe(true);

    const compressed = getFireCompressedDueSkills(profile, 'math', tLater);
    expect(compressed).toContain('m-add-20');
    expect(compressed).not.toContain('m-make-10');

    const res = recordAttempt(
      profile,
      'm-add-20',
      { correct: true, responseMs: 4200, scaffoldLevel: 0 },
      tLater
    );

    expect(res.fireEvents.some((e) => e.targetSkillId === 'm-make-10')).toBe(true);
    expect(res.profile.skills['m-make-10'].implicitCredit).toBeGreaterThan(0);
    expect(computeRetrievability(res.profile.skills['m-make-10'], tLater)).toBeGreaterThan(0.8);
    expect(isSkillDue(res.profile.skills['m-make-10'], tLater)).toBe(false);
  });

  it('triggers prerequisite remediation hint when a learner struggles with rusty prereq', () => {
    const t0 = 1_700_000_000_000;
    const profile = createLearnerProfile('Sam', '🐼', t0);
    profile.skills['m-make-10'] = {
      skillId: 'm-make-10',
      mastery: 0.85,
      stabilityDays: 1,
      lastReviewedAt: t0 - 5 * DAY_MS,
      attempts: 4,
      corrects: 4,
      streak: 4,
      fluentStreak: 2,
      implicitCredit: 0,
      avgResponseMs: 4000,
    };

    const miss = recordAttempt(
      profile,
      'm-place-value',
      { correct: false, responseMs: 6000, scaffoldLevel: 1 },
      t0
    );
    expect(miss.weakestPrereqForRemediation).toBe('m-make-10');
  });

  it('computes non-empty ancestor weights for deep skills', () => {
    const weights = getAncestorWeights('m-two-step-eq');
    expect(weights.get('m-balance-mult')).toBeGreaterThan(0.5);
    expect(weights.get('m-order-ops')).toBeGreaterThan(0.4);
  });
});

describe('Continuous Flow Engine & Adaptive Diagnostic', () => {
  it('smoothly advances past a mastered focus skill into the next frontier without stopping', () => {
    const now = 1_700_000_000_000;
    let profile = createLearnerProfile('FlowKid', '🦊', now);

    // Master m-subitize via fast-track
    for (let i = 0; i < 2; i++) {
      profile = recordAttempt(
        profile,
        'm-subitize',
        { correct: true, responseMs: 2200, scaffoldLevel: 1 },
        now + i * 2000
      ).profile;
    }

    const next = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 2,
        recentSkillIds: ['m-subitize', 'm-subitize'],
        recentModalities: ['recognize', 'write'],
        pendingRemediationSkillId: null,
      },
      now + 5000
    );

    // Focus automatically released and moved forward to m-count-10!
    expect(next.nextFocusSkillId).toBeNull();
    expect(next.item.skillId).toBe('m-count-10');
  });

  it('rapidly maps an advanced learner to a high frontier in <= 7 questions', () => {
    let diag = startDiagnostic('math');
    expect(diag.currentSkillId).toBeTruthy();

    let steps = 0;
    while (!diag.done && steps < 10) {
      diag = advanceDiagnostic(diag, true, 7);
      steps++;
    }

    expect(diag.done).toBe(true);
    expect(diag.history.length).toBeLessThanOrEqual(7);
    expect(diag.confirmedMastered.length).toBeGreaterThanOrEqual(12);

    const now = 1_700_000_000_000;
    const base = createLearnerProfile('Pro', '🚀', now);
    const placed = applyDiagnosticToProfile(base, diag, now);
    const nextSkill = pickNextBestSkill(placed, 'math', now);
    expect(SKILL_MAP[nextSkill].tier).toBeGreaterThanOrEqual(4);
  });

  it('composes an interleaved 6-item quest session with fading scaffolds', () => {
    const now = 1_700_000_000_000;
    const profile = createLearnerProfile('Mia', '🌟', now);
    profile.skills['m-count-10'] = {
      skillId: 'm-count-10',
      mastery: 0.9,
      stabilityDays: 3,
      lastReviewedAt: now - 4 * DAY_MS,
      attempts: 5,
      corrects: 5,
      streak: 5,
      fluentStreak: 3,
      implicitCredit: 0,
      avgResponseMs: 3000,
    };
    profile.skills['m-subitize'] = {
      skillId: 'm-subitize',
      mastery: 0.95,
      stabilityDays: 5,
      lastReviewedAt: now,
      attempts: 5,
      corrects: 5,
      streak: 5,
      fluentStreak: 3,
      implicitCredit: 0,
      avgResponseMs: 2500,
    };

    const quest = composeQuestSession(profile, 'm-make-5', 'math', now);
    expect(quest.items).toHaveLength(6);
    expect(quest.items.some((i) => i.role === 'review' || i.role === 'interleave')).toBe(true);
  });

  it('decays and clears recorded confusions on clean first-try solves (prevents infinite loop)', () => {
    const now = 1_700_000_000_000;
    let profile = createLearnerProfile('Lumi', '🦊', now);

    // Record 2 confusions on r-short-vowels and 1 on r-rhymes
    profile = recordAttempt(
      profile,
      'r-short-vowels',
      {
        correct: true,
        responseMs: 3200,
        scaffoldLevel: 1,
        mistakesBeforeSolve: 1,
        modality: 'recognize',
        confusion: { expected: 'tuli', chosen: 'tuuli' },
      },
      now
    ).profile;
    profile = recordAttempt(
      profile,
      'r-short-vowels',
      {
        correct: true,
        responseMs: 3100,
        scaffoldLevel: 1,
        mistakesBeforeSolve: 1,
        modality: 'recognize',
        confusion: { expected: 'tuli', chosen: 'tuuli' },
      },
      now + 3000
    ).profile;
    profile = recordAttempt(
      profile,
      'r-rhymes',
      {
        correct: true,
        responseMs: 3000,
        scaffoldLevel: 1,
        mistakesBeforeSolve: 1,
        modality: 'recognize',
        confusion: { expected: 'sukka', chosen: 'koira' },
      },
      now + 6000
    ).profile;

    expect(profile.confusions?.find((c) => c.skillId === 'r-short-vowels')?.count).toBe(2);

    // First clean solve decrements r-short-vowels count from 2 -> 1, leaves r-rhymes intact
    profile = recordAttempt(
      profile,
      'r-short-vowels',
      { correct: true, responseMs: 2800, scaffoldLevel: 1, modality: 'recognize' },
      now + 10000
    ).profile;
    expect(profile.confusions?.find((c) => c.skillId === 'r-short-vowels')?.count).toBe(1);
    expect(profile.confusions?.find((c) => c.skillId === 'r-rhymes')?.count).toBe(1);

    // Second clean solve decrements count to 0 and removes the record completely
    profile = recordAttempt(
      profile,
      'r-short-vowels',
      { correct: true, responseMs: 2500, scaffoldLevel: 1, modality: 'recognize' },
      now + 14000
    ).profile;
    expect(profile.confusions?.some((c) => c.skillId === 'r-short-vowels')).toBe(false);
    expect(profile.confusions?.find((c) => c.skillId === 'r-rhymes')?.count).toBe(1);
  });

  it('tracks recentlyMasteredIds, clears matching pinnedNextSkillId, and allows 16s fluency for write/build', () => {
    const now = 1_700_000_000_000;
    let profile = createLearnerProfile('Aino', '🦉', now);
    profile.pinnedNextSkillId = 'm-count-10';

    // Careful 13.5s freehand write solves still count as fluent!
    const r1 = recordAttempt(
      profile,
      'm-count-10',
      { correct: true, responseMs: 13500, scaffoldLevel: 1, modality: 'write' },
      now
    );
    expect(r1.profile.skills['m-count-10'].fluentStreak).toBe(1);
    profile = r1.profile;

    const r2 = recordAttempt(
      profile,
      'm-count-10',
      { correct: true, responseMs: 14200, scaffoldLevel: 1, modality: 'build' },
      now + 15000
    );
    expect(r2.newlyMastered).toBe(true);
    expect(r2.fastTracked).toBe(true);
    expect(r2.profile.recentlyMasteredIds).toContain('m-count-10');
    expect(r2.profile.pinnedNextSkillId).toBeNull();
  });

  it('allows replaying an already-mastered or due focus skill without wiping focus on step 0', () => {
    const t0 = 1_700_000_000_000;
    const profile = createLearnerProfile('ReplayKid', '🌟', t0);
    profile.skills['m-subitize'] = {
      skillId: 'm-subitize',
      mastery: 0.94,
      stabilityDays: 2,
      lastReviewedAt: t0 - 4 * DAY_MS, // due!
      attempts: 5,
      corrects: 5,
      streak: 5,
      fluentStreak: 3,
      implicitCredit: 0,
      avgResponseMs: 2600,
    };

    // Step 0 must NEVER wipe focusSkillId
    const step0 = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 0,
        recentSkillIds: [],
        recentModalities: [],
        pendingRemediationSkillId: null,
      },
      t0
    );
    expect(step0.item.skillId).toBe('m-subitize');
    expect(step0.nextFocusSkillId).toBe('m-subitize');

    // Step 1 and 2 continue replay on the already-mastered skill
    const step2 = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 2,
        recentSkillIds: ['m-subitize', 'm-subitize'],
        recentModalities: ['recognize', 'write'],
        pendingRemediationSkillId: null,
      },
      t0 + 5000
    );
    expect(step2.item.skillId).toBe('m-subitize');
    expect(step2.nextFocusSkillId).toBe('m-subitize');

    // Step 3 releases focus cleanly after 3 replay steps
    const step3 = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 3,
        recentSkillIds: ['m-subitize', 'm-subitize', 'm-subitize'],
        recentModalities: ['recognize', 'write', 'recognize'],
        pendingRemediationSkillId: null,
      },
      t0 + 8000
    );
    expect(step3.nextFocusSkillId).toBeNull();
  });

  it('builds balanced, deduplicated ChildFrontierStones respecting pinnedNextSkillId', () => {
    const now = 1_700_000_000_000;
    const profile = createLearnerProfile('StonesKid', '🐼', now);

    // Fresh learner in 'all' mode -> balanced across math & reading, no duplicates, no locked skills
    const allStones = getChildFrontierStones(profile, 'all', now, 3);
    expect(allStones).toHaveLength(3);
    const ids = new Set(allStones.map((s) => s.skillId));
    expect(ids.size).toBe(3);
    expect(allStones[0].role).toBe('recommended');
    expect(allStones[0].isPinned).toBe(false);
    const domains = new Set(allStones.map((s) => SKILL_MAP[s.skillId].domain));
    expect(domains.has('math')).toBe(true);
    expect(domains.has('reading')).toBe(true);

    // Adult pins a reading skill -> Stone 1 in 'reading' and 'all', ignored in 'math'
    profile.pinnedNextSkillId = 'r-cvc-blend';
    const pinnedReading = getChildFrontierStones(profile, 'reading', now, 3);
    expect(pinnedReading[0]).toMatchObject({
      skillId: 'r-cvc-blend',
      role: 'recommended',
      isPinned: true,
    });
    expect(new Set(pinnedReading.map((s) => s.skillId)).size).toBe(pinnedReading.length);

    const unpinnedMath = getChildFrontierStones(profile, 'math', now, 3);
    expect(unpinnedMath[0].isPinned).toBe(false);
    expect(SKILL_MAP[unpinnedMath[0].skillId].domain).toBe('math');
  });

  it('rotates Phase 2 modalities for missing-addend, sentence-decode, and word-writing skills', () => {
    const now = 1_700_000_000_000;
    const profile = createLearnerProfile('Phase2Kid', '🦊', now);

    const nextMod = (skillId: string, recentModalities: Array<'recognize' | 'write' | 'blend' | 'build' | 'manipulate'>) =>
      pickNextFlowItem(
        profile,
        {
          domainFilter: SKILL_MAP[skillId].domain,
          focusSkillId: skillId,
          stepIndex: 0,
          recentSkillIds: [],
          recentModalities,
          pendingRemediationSkillId: null,
        },
        now
      ).item.preferredModality;

    // m-missing-addend alternates 'build' <-> 'recognize'
    expect(nextMod('m-missing-addend', [])).toBe('build');
    expect(nextMod('m-missing-addend', ['build'])).toBe('recognize');
    expect(nextMod('m-missing-addend', ['recognize'])).toBe('build');

    // r-vowel-teams & r-r-controlled rotate blend -> build -> recognize
    for (const id of ['r-vowel-teams', 'r-r-controlled']) {
      expect(nextMod(id, [])).toBe('blend');
      expect(nextMod(id, ['blend'])).toBe('build');
      expect(nextMod(id, ['build'])).toBe('recognize');
      expect(nextMod(id, ['recognize'])).toBe('blend');
    }

    // r-compounds alternates 'build' <-> 'recognize'
    expect(nextMod('r-compounds', [])).toBe('build');
    expect(nextMod('r-compounds', ['build'])).toBe('recognize');

    // r-cvc-spell and r-magic-e invite 'write'
    expect(nextMod('r-cvc-spell', ['build'])).toBe('write');
    expect(nextMod('r-magic-e', [])).toBe('blend');
    expect(nextMod('r-magic-e', ['blend'])).toBe('build');
    expect(nextMod('r-magic-e', ['build'])).toBe('write');
  });

  it('rapidly escalates difficulty (1->2->3), fades scaffolding (2->1->0), and restores scaffold 2 on mistake', () => {
    const now = 1_700_000_000_000;
    let profile = createLearnerProfile('EscalatorKid', '🦊', now);
    const skillId = 'm-place-value'; // Tier 3 skill (fast-track threshold = 3)

    // Initial state: difficulty 1, scaffold 2
    expect(getRecommendedDifficulty(profile.skills[skillId])).toBe(1);
    expect(getRecommendedScaffoldLevel(profile.skills[skillId])).toBe(2);

    // After 1 clean solve (streak = 1): difficulty -> 2, scaffold -> 1
    profile = recordAttempt(
      profile,
      skillId,
      { correct: true, responseMs: 4200, scaffoldLevel: 2, modality: 'build' },
      now
    ).profile;
    expect(profile.skills[skillId].streak).toBe(1);
    expect(getRecommendedDifficulty(profile.skills[skillId])).toBe(2);
    expect(getRecommendedScaffoldLevel(profile.skills[skillId])).toBe(1);

    // After 2 clean solves (streak = 2): difficulty -> 3, scaffold -> 0 (no crutches!)
    profile = recordAttempt(
      profile,
      skillId,
      { correct: true, responseMs: 3900, scaffoldLevel: 1, modality: 'build' },
      now + 5000
    ).profile;
    expect(profile.skills[skillId].streak).toBe(2);
    expect(getRecommendedDifficulty(profile.skills[skillId])).toBe(3);
    expect(getRecommendedScaffoldLevel(profile.skills[skillId])).toBe(0);

    // After a mistake (streak -> 0): calmly restores scaffoldLevel = 2!
    profile = recordAttempt(
      profile,
      skillId,
      { correct: true, responseMs: 5000, scaffoldLevel: 0, mistakesBeforeSolve: 1, modality: 'build' },
      now + 10000
    ).profile;
    expect(profile.skills[skillId].streak).toBe(0);
    expect(getRecommendedScaffoldLevel(profile.skills[skillId])).toBe(2);
  });

  it('fast-tracks Tier 1-2 skills on 2 effortless first-try solves even with scaffoldLevel 2 on attempt 1', () => {
    const now = 1_700_000_000_000;
    let profile = createLearnerProfile('QuickKid', '🚀', now);

    const r1 = recordAttempt(
      profile,
      'm-make-5',
      { correct: true, responseMs: 550, scaffoldLevel: 2, modality: 'manipulate' },
      now
    );
    expect(r1.profile.skills['m-make-5'].effortlessStreak).toBe(1);
    expect(r1.newlyMastered).toBe(false);
    profile = r1.profile;

    const r2 = recordAttempt(
      profile,
      'm-make-5',
      { correct: true, responseMs: 600, scaffoldLevel: 1, modality: 'build' },
      now + 3000
    );
    expect(r2.profile.skills['m-make-5'].effortlessStreak).toBe(2);
    expect(r2.fastTracked).toBe(true);
    expect(r2.newlyMastered).toBe(true);
  });

  it('escalates current skill on 2 clean solves and injects a next-tier stretch challenge on every 3rd clean solve', () => {
    const now = 1_700_000_000_000;
    const profile = createLearnerProfile('StretchKid', '🌟', now);

    // 2 consecutive clean solves -> pushes current skill straight to difficulty 3, scaffold 0, generative modality ('write')
    const escalated = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 1,
        recentSkillIds: ['m-subitize'],
        recentModalities: ['recognize'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 2,
      },
      now
    );
    expect(escalated.item.role).toBe('target');
    expect(escalated.item.difficulty).toBe(3);
    expect(escalated.item.scaffoldLevel).toBe(0);
    expect(escalated.item.preferredModality).toBe('write');

    // 3 consecutive clean solves at stepIndex 2 (2 % 3 === 2) -> injects Stretch Frontier Challenge 1 tier ahead!
    const stretch = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize', // Tier 1
        stepIndex: 2,
        recentSkillIds: ['m-subitize', 'm-subitize'],
        recentModalities: ['recognize', 'write'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 3,
      },
      now + 4000
    );
    expect(stretch.item.role).toBe('stretch');
    expect(SKILL_MAP[stretch.item.skillId].tier).toBe(2);
    expect(stretch.item.difficulty).toBe(2);
    expect(stretch.item.scaffoldLevel).toBe(1);

    // After resetting consecutiveCleanSolves = 0 (mistake), drops smoothly back to supportive scaffolding
    const fallback = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 3,
        recentSkillIds: ['m-subitize'],
        recentModalities: ['write'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 0,
      },
      now + 8000
    );
    expect(fallback.item.role).toBe('target');
    expect(fallback.item.scaffoldLevel).toBe(2);
    expect(fallback.item.difficulty).toBe(1);
  });
});

describe('Criticality (Edge-of-Chaos) Engine, Live Challenge Bias & Surprise Scheduling', () => {
  it('applies challengeBias (-1, 0, 1) with proper clamping in getRecommendedDifficulty & getRecommendedScaffoldLevel', () => {
    const midProgress = {
      skillId: 'm-add-10',
      mastery: 0.4,
      stabilityDays: 2,
      lastReviewedAt: 1_700_000_000_000,
      attempts: 2,
      corrects: 2,
      streak: 1,
      fluentStreak: 1,
      implicitCredit: 0,
      avgResponseMs: 3200,
    };

    // Baseline (bias = 0 / omitted): difficulty 2, scaffold 1
    expect(getRecommendedDifficulty(midProgress)).toBe(2);
    expect(getRecommendedDifficulty(midProgress, 0)).toBe(2);
    expect(getRecommendedScaffoldLevel(midProgress)).toBe(1);
    expect(getRecommendedScaffoldLevel(midProgress, 0)).toBe(1);

    // Harder (bias = +1): difficulty +1 (3), scaffold -1 (0)
    expect(getRecommendedDifficulty(midProgress, 1)).toBe(3);
    expect(getRecommendedScaffoldLevel(midProgress, 1)).toBe(0);

    // Easier (bias = -1): difficulty -1 (1), scaffold +1 (2)
    expect(getRecommendedDifficulty(midProgress, -1)).toBe(1);
    expect(getRecommendedScaffoldLevel(midProgress, -1)).toBe(2);

    // Clamping at boundaries for brand-new skill (base diff 1, base scaffold 2)
    expect(getRecommendedDifficulty(undefined, -1)).toBe(1);
    expect(getRecommendedScaffoldLevel(undefined, -1)).toBe(2);
    expect(getRecommendedDifficulty(undefined, 1)).toBe(2);
    expect(getRecommendedScaffoldLevel(undefined, 1)).toBe(1);

    // Clamping at boundaries for high-streak skill (base diff 3, base scaffold 0)
    const masteredProg = { ...midProgress, mastery: 0.9, streak: 3 };
    expect(getRecommendedDifficulty(masteredProg, 1)).toBe(3);
    expect(getRecommendedScaffoldLevel(masteredProg, 1)).toBe(0);
    expect(getRecommendedDifficulty(masteredProg, -1)).toBe(2);
    expect(getRecommendedScaffoldLevel(masteredProg, -1)).toBe(1);
  });

  it('targets the ~75-85% edge-of-chaos zone via computeCriticalityAdjustment', () => {
    // Insufficient / neutral history -> 0
    expect(computeCriticalityAdjustment([])).toBe(0);
    expect(computeCriticalityAdjustment([true, true, true])).toBe(0);
    expect(computeCriticalityAdjustment([true, false])).toBe(0);

    // 75% mastery sweet spot (3 of last 4 clean) -> 0
    expect(computeCriticalityAdjustment([true, true, false, true])).toBe(0);
    expect(computeCriticalityAdjustment([false, false, true, true, true])).toBe(0);

    // 4+ clean solves in a row (100% clean) -> +1 (push complexity UP!)
    expect(computeCriticalityAdjustment([true, true, true, true])).toBe(1);
    expect(computeCriticalityAdjustment([false, true, true, true, true])).toBe(1);

    // Recent accuracy < 60% (2+ struggles in last 4) -> -1 (add supportive scaffolding)
    expect(computeCriticalityAdjustment([true, false, true, false])).toBe(-1);
    expect(computeCriticalityAdjustment([false, false])).toBe(-1);
    expect(computeCriticalityAdjustment([true, false, false])).toBe(-1);
    expect(computeCriticalityAdjustment([true, true, true, false, false])).toBe(-1);
  });

  it('schedules difficulty 3, scaffold 0, generative modality, and every-2nd-step stretch surprises under bias === 1', () => {
    const now = 1_700_000_000_000;
    const profile = createLearnerProfile('FireKid', '🔥', now);
    profile.challengeBias = 1;

    // Even step (stepIndex 0): primary target with difficulty 3, scaffold 0, generative modality
    // Even if recentCleanFlags had struggles, explicit bias === 1 takes precedence!
    const step0 = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 0,
        recentSkillIds: [],
        recentModalities: [],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 0,
        recentCleanFlags: [false, false, false, false],
      },
      now
    );
    expect(step0.item.role).toBe('target');
    expect(step0.item.difficulty).toBe(3);
    expect(step0.item.scaffoldLevel).toBe(0);
    expect(step0.item.preferredModality).toBe('write');

    // Every 2nd step (stepIndex 1, 3): injects 1-tier-up stretch with isSurprise: true, diff 3, scaffold 0
    const step1 = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 1,
        recentSkillIds: ['m-subitize'],
        recentModalities: ['write'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 0,
        challengeBias: 1,
      },
      now + 3000
    );
    expect(step1.item.role).toBe('stretch');
    expect(step1.item.isSurprise).toBe(true);
    expect(SKILL_MAP[step1.item.skillId].tier).toBe(2);
    expect(step1.item.difficulty).toBe(3);
    expect(step1.item.scaffoldLevel).toBe(0);

    const step3 = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 3,
        recentSkillIds: ['m-subitize'],
        recentModalities: ['write'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 0,
        challengeBias: 1,
      },
      now + 6000
    );
    expect(step3.item.role).toBe('stretch');
    expect(step3.item.isSurprise).toBe(true);
    expect(step3.item.difficulty).toBe(3);
    expect(step3.item.scaffoldLevel).toBe(0);
  });

  it('never injects stretch challenges and always serves difficulty 1, scaffold 2 concrete manipulatives under bias === -1', () => {
    const now = 1_700_000_000_000;
    const profile = createLearnerProfile('CalmKid', '🌱', now);

    // Test across multiple steps including steps where stretch or escalation would normally trigger
    for (const stepIndex of [0, 1, 2, 3, 5]) {
      const nextMath = pickNextFlowItem(
        profile,
        {
          domainFilter: 'math',
          focusSkillId: 'm-subitize',
          stepIndex,
          recentSkillIds: ['m-subitize'],
          recentModalities: ['recognize'],
          pendingRemediationSkillId: null,
          consecutiveCleanSolves: 5,
          challengeBias: -1,
          recentCleanFlags: [true, true, true, true],
        },
        now + stepIndex * 2000
      );
      expect(nextMath.item.role).not.toBe('stretch');
      expect(nextMath.item.isSurprise).toBeFalsy();
      expect(nextMath.item.difficulty).toBe(1);
      expect(nextMath.item.scaffoldLevel).toBe(2);
      expect(nextMath.item.preferredModality).toBe('manipulate');
    }

    // Reading in Easier mode avoids freehand write and serves gentle concrete recognition/blending
    const nextReading = pickNextFlowItem(
      profile,
      {
        domainFilter: 'reading',
        focusSkillId: 'r-satpin',
        stepIndex: 2,
        recentSkillIds: ['r-satpin'],
        recentModalities: ['recognize'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 4,
        challengeBias: -1,
      },
      now + 12000
    );
    expect(nextReading.item.role).not.toBe('stretch');
    expect(nextReading.item.difficulty).toBe(1);
    expect(nextReading.item.scaffoldLevel).toBe(2);
    expect(nextReading.item.preferredModality).toBe('recognize');
  });

  it('injects Surprise Wonder Twists in Auto mode (bias === 0) and reacts to criticality recentCleanFlags', () => {
    const now = 1_700_000_000_000;
    const profile = createLearnerProfile('AutoKid', '⭐', now);

    // Auto mode (effectiveBias === 0), stepIndex 2 (2 % 5 === 2), cleanStreak 2 -> causal discovery surprise!
    const readingSurprise = pickNextFlowItem(
      profile,
      {
        domainFilter: 'reading',
        focusSkillId: 'r-satpin',
        stepIndex: 2,
        recentSkillIds: ['r-satpin', 'r-satpin'],
        recentModalities: ['recognize', 'write'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 2,
        challengeBias: 0,
        recentCleanFlags: [true, false, true, true], // 75% sweet spot -> criticality 0
      },
      now
    );
    expect(readingSurprise.item.isSurprise).toBe(true);
    expect(readingSurprise.item.preferredModality).toBe('blend');

    const mathSurprise = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-add-10',
        stepIndex: 7, // 7 % 5 === 2
        recentSkillIds: ['m-add-10'],
        recentModalities: ['build'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 2,
        challengeBias: 0,
        recentCleanFlags: [true, false, true, true],
      },
      now + 4000
    );
    expect(mathSurprise.item.isSurprise).toBe(true);
    expect(mathSurprise.item.preferredModality).toBe('manipulate');

    // Auto mode + 4 consecutive clean flags in recentCleanFlags -> criticality +1 triggers stretch on odd step!
    const autoCriticalityUp = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 1,
        recentSkillIds: ['m-subitize'],
        recentModalities: ['recognize'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 1,
        challengeBias: 0,
        recentCleanFlags: [true, true, true, true],
      },
      now + 8000
    );
    expect(autoCriticalityUp.item.role).toBe('stretch');
    expect(autoCriticalityUp.item.isSurprise).toBe(true);
    expect(autoCriticalityUp.item.difficulty).toBe(3);
    expect(autoCriticalityUp.item.scaffoldLevel).toBe(0);

    // Auto mode + struggling recentCleanFlags -> criticality -1 softens to diff 1, scaffold 2, no stretch
    const autoCriticalityDown = pickNextFlowItem(
      profile,
      {
        domainFilter: 'math',
        focusSkillId: 'm-subitize',
        stepIndex: 2,
        recentSkillIds: ['m-subitize'],
        recentModalities: ['write'],
        pendingRemediationSkillId: null,
        consecutiveCleanSolves: 3,
        challengeBias: 0,
        recentCleanFlags: [true, false, false, true],
      },
      now + 12000
    );
    expect(autoCriticalityDown.item.role).toBe('target');
    expect(autoCriticalityDown.item.difficulty).toBe(1);
    expect(autoCriticalityDown.item.scaffoldLevel).toBe(2);
    expect(autoCriticalityDown.item.preferredModality).toBe('manipulate');
  });
});
