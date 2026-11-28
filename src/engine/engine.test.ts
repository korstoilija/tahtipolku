import { describe, expect, it } from 'vitest';
import { getAllAncestors, getAncestorWeights, SKILL_MAP, SKILLS } from './curriculum';
import {
  computeRetrievability,
  createLearnerProfile,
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
});
