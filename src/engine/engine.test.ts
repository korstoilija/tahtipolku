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
      // Acyclic check: no skill is its own ancestor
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

describe('Mastery, Spaced Repetition & FIRe', () => {
  it('reaches mastery after consistent correct answers and unlocks downstream frontier', () => {
    const now = 1_700_000_000_000;
    let profile = createLearnerProfile('Ada', '🦉', now);

    for (let i = 0; i < 4; i++) {
      profile = recordAttempt(
        profile,
        'm-subitize',
        { correct: true, responseMs: 3000, scaffoldLevel: 0 },
        now + i * 1000
      ).profile;
      profile = recordAttempt(
        profile,
        'm-count-10',
        { correct: true, responseMs: 3000, scaffoldLevel: 0 },
        now + i * 1000
      ).profile;
    }

    expect(isSkillMastered(profile.skills['m-subitize'])).toBe(true);
    expect(isSkillMastered(profile.skills['m-count-10'])).toBe(true);
    expect(getSkillStatus('m-make-5', profile, now + 5000)).toBe('frontier');
  });

  it('propagates FIRe implicit repetition down prerequisite edges and prevents redundant reviews', () => {
    const t0 = 1_700_000_000_000;
    let profile = createLearnerProfile('Leo', '🚀', t0);

    // Master m-count-10 -> m-make-5 -> m-make-10 -> m-add-20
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
        implicitCredit: 0,
        avgResponseMs: 3500,
      };
    }

    // Advance 3 days -> retrievability drops below threshold, making them due
    const tLater = t0 + 3 * DAY_MS;
    expect(isSkillDue(profile.skills['m-make-10'], tLater)).toBe(true);
    expect(isSkillDue(profile.skills['m-add-20'], tLater)).toBe(true);

    // FIRe review compression should prioritize m-add-20 and suppress redundant ancestors
    const compressed = getFireCompressedDueSkills(profile, 'math', tLater);
    expect(compressed).toContain('m-add-20');
    expect(compressed).not.toContain('m-make-10');

    // Solving m-add-20 correctly flows FIRe credit down to m-make-10 and clears its due state!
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
      lastReviewedAt: t0 - 5 * DAY_MS, // very rusty!
      attempts: 4,
      corrects: 4,
      streak: 4,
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

describe('Adaptive Diagnostic & Interleaved Quest Scheduler', () => {
  it('rapidly maps an advanced learner to a high frontier in <= 7 questions', () => {
    let diag = startDiagnostic('math');
    expect(diag.currentSkillId).toBeTruthy();

    // Answer all correctly -> should infer many mastered skills quickly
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
      lastReviewedAt: now - 4 * DAY_MS, // due!
      attempts: 5,
      corrects: 5,
      streak: 5,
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
      implicitCredit: 0,
      avgResponseMs: 2500,
    };

    const quest = composeQuestSession(profile, 'm-make-5', 'math', now);
    expect(quest.items).toHaveLength(6);
    expect(quest.items.some((i) => i.role === 'review' || i.role === 'interleave')).toBe(true);
    // First target item starts with higher scaffold than last target item
    const targetItems = quest.items.filter((i) => i.role === 'target');
    expect(targetItems[0].scaffoldLevel).toBeGreaterThanOrEqual(
      targetItems[targetItems.length - 1].scaffoldLevel
    );
  });
});
