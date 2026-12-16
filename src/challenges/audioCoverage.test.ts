import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRAISE_PHRASES } from '../audio/soundEngine';
import {
  evaluateGlyphDrawing,
  GLYPH_TEMPLATES,
} from '../components/manipulatives/glyphTemplates';
import { SKILLS } from '../engine/curriculum';
import type { Modality } from '../engine/types';
import { generateChallenge, getChallengeTargetKey } from './index';

const MANIFEST_PATH = path.resolve(process.cwd(), 'public/audio/manifest.json');
const MODALITIES: Array<Modality | undefined> = [
  undefined,
  'recognize',
  'write',
  'blend',
  'build',
  'manipulate',
];

describe('100% Finnish Offline Audio Coverage, Grammar & Writing Audit', () => {
  it('covers 100% of spoken phrases across all 44 skills and all v2 modalities with zero grammar errors', () => {
    const manifest: Record<string, string> = JSON.parse(
      fs.readFileSync(MANIFEST_PATH, 'utf8')
    );

    const missing = new Set<string>();
    const grammarErrors: string[] = [];
    const badGrammarRegex =
      /\b1 tähteä\b|\b1 askelta\b|\b1 palaa\b|\b1 kymppiä\b|\b1 ykköstä\b|:llä\b|:stä\b|\bx:n\b/i;

    for (const phrase of PRAISE_PHRASES) {
      if (!manifest[phrase]) missing.add(`[praise] ${phrase}`);
    }

    for (const skill of SKILLS) {
      if (!manifest[skill.title]) missing.add(skill.title);
    }

    for (const skill of SKILLS) {
      for (let i = 0; i < 36; i++) {
        const diff = ((i % 3) + 1) as 1 | 2 | 3;
        const mod = MODALITIES[i % MODALITIES.length];
        const ch = generateChallenge(skill.id, diff, mod);
        expect(ch.modality, `Missing explicit modality on ${skill.id} (${ch.kind})`).toBeDefined();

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
        } else if (ch.kind === 'writing') {
          spokenFields.push(ch.speakAudio, ch.contextWord, ch.targetWord?.toLowerCase());
        } else if (ch.kind === 'morpheme-snap') {
          spokenFields.push(ch.resultingWord);
        } else if (ch.kind === 'phoneme-stretch') {
          spokenFields.push(ch.targetWord, ...Object.keys(ch.wordMeanings));
        } else if (ch.kind === 'syllable-drum' || ch.kind === 'syllable-slice') {
          spokenFields.push(ch.word, ...ch.syllables);
        } else if (ch.kind === 'sentence-decode') {
          spokenFields.push(ch.fullSentence, ...ch.words.map((w) => w.toLowerCase()));
        } else if (ch.kind === 'word-spinner') {
          spokenFields.push(ch.targetWord, ...Object.keys(ch.wordMeanings));
        } else if (ch.kind === 'rule-machine') {
          // spokenPrompt, hint, explanation are audited above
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

        if (ch.kind === 'cuisenaire') {
          expect(ch.targetLength).toBeGreaterThan(ch.givenLength);
          expect(ch.trayRods.length).toBeGreaterThanOrEqual(3);
        }
        if (ch.kind === 'writing') {
          const glyphs = ch.targetWord
            ? Array.from(ch.caseMode === 'lower' ? ch.targetWord.toLowerCase() : ch.targetWord.toUpperCase())
            : [ch.caseMode === 'lower' ? ch.targetGlyph.toLowerCase() : ch.targetGlyph.toUpperCase()];
          for (const g of glyphs) {
            expect(GLYPH_TEMPLATES[g], `Missing glyph template for "${g}"`).toBeDefined();
          }
        }
        if (ch.kind === 'division-dealer') {
          expect(ch.dividend).toBe(ch.divisor * ch.quotient);
          expect(ch.dividend).toBeLessThanOrEqual(30);
        }
        if (ch.kind === 'skip-jump') {
          expect(ch.sequence.length).toBe(5);
          expect(ch.sequence[ch.missingIndex]).toBe(ch.answer);
          expect(ch.choices).toContain(ch.answer);
        }
        if (ch.kind === 'word-spinner') {
          expect(ch.onsets.length).toBeGreaterThanOrEqual(2);
          expect(`${ch.onsets[ch.initialIndex]}${ch.rime}`).not.toBe(ch.targetWord);
          expect(ch.wordMeanings[ch.targetWord]).toBe(ch.targetEmoji);
        }
        if (ch.kind === 'rule-machine') {
          expect(ch.examples.length).toBeGreaterThanOrEqual(3);
          expect(ch.choices).toContain(ch.answer);
          expect(ch.ruleBadge.length).toBeGreaterThan(0);
        }
      }
    }

    expect(grammarErrors, `Grammar issues:\n${grammarErrors.join('\n')}`).toEqual([]);
    expect(
      Array.from(missing),
      `Missing from public/audio/manifest.json:\n${Array.from(missing).join('\n')}`
    ).toEqual([]);
  });

  it('freehand stroke recognizer passes authentic drawn letters/digits and rejects dots & random scribbles', () => {
    // Authentic slightly wobbly 'A' drawn freehand -> MUST PASS
    const wobblyA = GLYPH_TEMPLATES.A.map((st) =>
      st.map((p) => ({ x: p.x * 0.8 + 12, y: p.y * 0.8 + 8 }))
    );
    expect(evaluateGlyphDrawing('A', wobblyA, true).passed).toBe(true);

    // Authentic '5' -> MUST PASS
    expect(evaluateGlyphDrawing('5', GLYPH_TEMPLATES['5'], false).passed).toBe(true);

    // Single dot / tiny tap -> MUST REJECT (no reward hacking!)
    const tinyDot = [[{ x: 50, y: 50 }, { x: 52, y: 51 }]];
    expect(evaluateGlyphDrawing('A', tinyDot, true).passed).toBe(false);

    // Wild zig-zag scribble covering the whole slate -> MUST REJECT!
    const scribble = [
      Array.from({ length: 40 }, (_, i) => ({
        x: i % 2 === 0 ? 10 : 90,
        y: 10 + i * 2,
      })),
    ];
    expect(evaluateGlyphDrawing('A', scribble, false).passed).toBe(false);

    // Every Finnish lowercase glyph template (a–ö) exists and passes both guided & freehand!
    const finnishLowercase = [
      'a', 'i', 'o', 'u', 'e', 's', 'n', 't', 'l', 'm', 'k', 'p', 'r',
      'v', 'h', 'j', 'ä', 'ö', 'y', 'd', 'g', 'b', 'f', 'c', 'w',
    ];
    for (const ch of finnishLowercase) {
      const tpl = GLYPH_TEMPLATES[ch];
      expect(tpl, `Missing lowercase glyph template for "${ch}"`).toBeDefined();
      expect(evaluateGlyphDrawing(ch, tpl, false).passed, `Guided failed for "${ch}"`).toBe(true);
      expect(evaluateGlyphDrawing(ch, tpl, true).passed, `Freehand failed for "${ch}"`).toBe(true);
    }
  });

  it('enforces anti-repeat keys, confusion contrast targeting, and multiplication visual arrays', () => {
    const first = generateChallenge('r-short-vowels', 2, 'recognize');
    const firstKey = getChallengeTargetKey(first);
    const second = generateChallenge('r-short-vowels', 2, 'recognize', {
      avoidKeys: new Set([firstKey]),
    });
    expect(getChallengeTargetKey(second)).not.toBe(firstKey);

    const contrasted = generateChallenge('r-mdgock', 2, 'recognize', {
      confusionContrast: { expected: 'm', distractor: 'n' },
    });
    expect(contrasted.kind).toBe('choice');
    if (contrasted.kind === 'choice') {
      expect(contrasted.answerId).toBe('m');
      expect(contrasted.choices.some((c) => c.id === 'n')).toBe(true);
    }

    const mult = generateChallenge('m-mult-core', 1, 'recognize');
    expect(mult.kind).toBe('choice');
    if (mult.kind === 'choice') {
      expect(mult.visualArray).toBeDefined();
      expect(mult.visualArray!.rows * mult.visualArray!.cols).toBe(Number(mult.answerId));
    }
  });
});
