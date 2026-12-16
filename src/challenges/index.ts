import { SKILL_MAP } from '../engine/curriculum';
import type { Challenge, Modality } from '../engine/types';
import { generateMathChallenge } from './mathGenerators';
import { generateReadingChallenge } from './readingGenerators';

export interface ChallengeOptions {
  avoidKeys?: Set<string>;
  confusionContrast?: { expected: string; distractor: string };
}

export function getChallengeTargetKey(ch: Challenge): string {
  switch (ch.kind) {
    case 'choice':
      return `${ch.skillId}:choice:${ch.answerId}:${ch.visualBadge ?? ''}`;
    case 'writing':
      return `${ch.skillId}:write:${ch.targetWord ?? ch.targetGlyph}:${ch.caseMode ?? 'upper'}:${ch.wordMask ?? ''}`;
    case 'phonics-blend':
      return `${ch.skillId}:blend:${ch.targetWord}`;
    case 'phonics-build':
      return `${ch.skillId}:build:${ch.targetWord}`;
    case 'morpheme-snap':
      return `${ch.skillId}:morph:${ch.resultingWord}`;
    case 'ten-frame':
      return `${ch.skillId}:tf:${ch.initialCount}:${ch.targetTotal}`;
    case 'dot-subitize':
      return `${ch.skillId}:sub:${ch.answer}`;
    case 'compare':
      return `${ch.skillId}:cmp:${ch.leftCount}:${ch.rightCount}`;
    case 'number-line':
      return `${ch.skillId}:nl:${ch.start}:${ch.jump}`;
    case 'place-value':
      return `${ch.skillId}:pv:${ch.targetNumber}`;
    case 'array-builder':
      return `${ch.skillId}:arr:${ch.rows}x${ch.cols}`;
    case 'fraction-bar':
      return `${ch.skillId}:frac:${ch.targetNumerator}/${ch.denominator}`;
    case 'balance-scale':
      return `${ch.skillId}:bal:${ch.coef}x+${ch.leftConst}=${ch.rightConst}`;
    case 'cuisenaire':
      return `${ch.skillId}:cuis:${ch.givenLength}:${ch.targetLength}`;
    case 'phoneme-stretch':
      return `${ch.skillId}:stretch:${ch.targetWord}`;
    case 'syllable-drum':
      return `${ch.skillId}:drum:${ch.word}`;
    case 'syllable-slice':
      return `${ch.skillId}:slice:${ch.word}`;
    case 'sentence-decode':
      return `${ch.skillId}:sent:${ch.fullSentence}`;
    case 'division-dealer':
      return `${ch.skillId}:div:${ch.dividend}/${ch.divisor}`;
    case 'skip-jump':
      return `${ch.skillId}:skip:${ch.step}:${ch.sequence.join(',')}:${ch.missingIndex}`;
    case 'word-spinner':
      return `${ch.skillId}:spin:${ch.targetWord}`;
    case 'rule-machine':
      return `${ch.skillId}:rule:${ch.ruleBadge}:${ch.testInput}`;
  }
}

export function generateChallenge(
  skillId: string,
  difficulty: 1 | 2 | 3,
  preferredModality?: Modality,
  options?: ChallengeOptions
): Challenge {
  const node = SKILL_MAP[skillId];
  const makeOnce = () =>
    node?.domain === 'reading'
      ? generateReadingChallenge(
          skillId,
          difficulty,
          preferredModality,
          options?.confusionContrast
        )
      : generateMathChallenge(skillId, difficulty, preferredModality);

  let ch = makeOnce();
  if (!options?.avoidKeys || options.avoidKeys.size === 0) {
    return ch;
  }

  for (let attempt = 0; attempt < 7; attempt++) {
    if (!options.avoidKeys.has(getChallengeTargetKey(ch))) {
      return ch;
    }
    ch = makeOnce();
  }
  return ch;
}
