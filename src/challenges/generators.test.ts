import { describe, expect, it } from 'vitest';
import { SKILLS } from '../engine/curriculum';
import { generateChallenge } from './index';

describe('All 44 Skill Challenge Generators', () => {
  it('generates valid interactive challenges for every skill across difficulties 1–3', () => {
    for (const skill of SKILLS) {
      for (const diff of [1, 2, 3] as const) {
        const ch = generateChallenge(skill.id, diff);
        expect(ch.skillId).toBe(skill.id);
        expect(ch.prompt.length).toBeGreaterThanOrEqual(3);
        expect((ch.spokenPrompt ?? '').length).toBeGreaterThan(5);
        expect(ch.explanation.length).toBeGreaterThanOrEqual(2);

        if (ch.kind === 'choice') {
          expect(ch.choices.length).toBeGreaterThanOrEqual(3);
          expect(ch.choices.some((c) => c.id === ch.answerId)).toBe(true);
        }
        if (ch.kind === 'phonics-blend') {
          expect(ch.tiles.length).toBeGreaterThanOrEqual(2);
          expect(ch.choices.some((c) => c.id === ch.answerId)).toBe(true);
        }
        if (ch.kind === 'phonics-build') {
          expect(ch.solutionTiles.length).toBeGreaterThanOrEqual(2);
          expect(ch.bankTiles.length).toBeGreaterThanOrEqual(ch.solutionTiles.length);
        }
        if (ch.kind === 'morpheme-snap') {
          expect(ch.solution.length).toBe(ch.slots.length);
          ch.solution.forEach((sol, idx) => {
            expect(ch.optionsPerSlot[idx]).toContain(sol);
          });
        }
        if (ch.kind === 'balance-scale') {
          expect(ch.choices).toContain(ch.answer);
        }
      }
    }
  });
});
