import { SKILL_MAP } from '../engine/curriculum';
import type { Challenge, Modality } from '../engine/types';
import { generateMathChallenge } from './mathGenerators';
import { generateReadingChallenge } from './readingGenerators';

export function generateChallenge(
  skillId: string,
  difficulty: 1 | 2 | 3,
  preferredModality?: Modality
): Challenge {
  const node = SKILL_MAP[skillId];
  if (node?.domain === 'reading') {
    return generateReadingChallenge(skillId, difficulty, preferredModality);
  }
  return generateMathChallenge(skillId, difficulty, preferredModality);
}
