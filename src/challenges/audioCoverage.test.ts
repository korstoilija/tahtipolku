import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SKILLS } from '../engine/curriculum';
import { generateChallenge } from './index';

const MANIFEST_PATH = path.resolve(process.cwd(), 'public/audio/manifest.json');

describe('100% Finnish Offline Audio Coverage & Grammar Audit', () => {
  it('covers 100% of spoken phrases across all 44 skills with zero grammar errors', () => {
    const manifest: Record<string, string> = JSON.parse(
      fs.readFileSync(MANIFEST_PATH, 'utf8')
    );

    const missing = new Set<string>();
    const grammarErrors: string[] = [];
    const badGrammarRegex =
      /\b1 tähteä\b|\b1 askelta\b|\b1 palaa\b|\b1 kymppiä\b|\b1 ykköstä\b|:llä\b|:stä\b|\bx:n\b/i;

    // Check every skill title is baked
    for (const skill of SKILLS) {
      if (!manifest[skill.title]) missing.add(skill.title);
    }

    // Generate 35 challenges per skill (1,540 challenges total!) across difficulties 1-3
    for (const skill of SKILLS) {
      for (let i = 0; i < 35; i++) {
        const diff = ((i % 3) + 1) as 1 | 2 | 3;
        const ch = generateChallenge(skill.id, diff);

        const spokenFields: Array<string | undefined> = [
          ch.spokenPrompt,
          ch.hint,
          ch.explanation,
        ];

        if (ch.kind === 'choice') {
          spokenFields.push(ch.audioWord);
          for (const c of ch.choices) spokenFields.push(c.speakText);
        } else if (ch.kind === 'phonics-blend') {
          for (const t of ch.tiles) spokenFields.push(t.phonemeSpeak);
          spokenFields.push(ch.targetWord);
          for (const c of ch.choices) spokenFields.push(c.word);
        } else if (ch.kind === 'phonics-build') {
          spokenFields.push(ch.speakWord);
          for (const t of ch.bankTiles) spokenFields.push(t.phonemeSpeak);
        } else if (ch.kind === 'morpheme-snap') {
          spokenFields.push(ch.resultingWord);
        }

        for (const text of spokenFields) {
          if (!text) continue;
          const clean = text.trim();
          if (!manifest[clean]) {
            missing.add(`[${skill.id}] ${clean}`);
          }
          if (badGrammarRegex.test(clean)) {
            grammarErrors.push(`[${skill.id}] ${clean}`);
          }
        }

        // Task solvability sanity checks
        if (ch.kind === 'ten-frame') {
          expect(ch.targetTotal).toBeGreaterThan(ch.initialCount);
          expect(ch.targetTotal).toBeLessThanOrEqual(ch.frameSize);
        }
        if (ch.kind === 'number-line') {
          expect(ch.answer).toBe(ch.start + ch.jump);
          expect(ch.answer).toBeGreaterThanOrEqual(ch.min);
          expect(ch.answer).toBeLessThanOrEqual(ch.max);
        }
        if (ch.kind === 'fraction-bar') {
          expect(ch.targetNumerator).toBeGreaterThanOrEqual(1);
          expect(ch.targetNumerator).toBeLessThan(ch.denominator);
        }
        if (ch.kind === 'balance-scale') {
          expect(ch.coef * ch.answer + ch.leftConst).toBe(ch.rightConst);
          expect(ch.choices).toContain(ch.answer);
        }
      }
    }

    expect(grammarErrors, `Grammar issues:\n${grammarErrors.join('\n')}`).toEqual([]);
    expect(Array.from(missing), `Missing from public/audio/manifest.json:\n${Array.from(missing).join('\n')}`).toEqual([]);
  });
});
