import { SKILL_MAP } from '../engine/curriculum';
import type { Challenge } from '../engine/types';
import { generateMathChallenge } from './mathGenerators';
import { generateReadingChallenge } from './readingGenerators';

export function generateChallenge(skillId: string, difficulty: 1 | 2 | 3): Challenge {
  const node = SKILL_MAP[skillId];
  if (node?.domain === 'reading') {
    return generateReadingChallenge(skillId, difficulty);
  }
  return generateMathChallenge(skillId, difficulty);
}
