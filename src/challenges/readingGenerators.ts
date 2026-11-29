import type { Challenge, Modality } from '../engine/types';

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function uid(skillId: string): string {
  return `${skillId}-${Math.random().toString(36).slice(2, 8)}`;
}

// Luonnolliset suomenkieliset kirjain- ja sanavihjeet
export const FI_LETTERS: Record<string, { word: string; emoji: string }> = {
  a: { word: 'aurinko', emoji: '☀️' },
  i: { word: 'ilmapallo', emoji: '🎈' },
  o: { word: 'omena', emoji: '🍎' },
  u: { word: 'uimapuku', emoji: '🏊' },
  e: { word: 'elefantti', emoji: '🐘' },
  s: { word: 'sieni', emoji: '🍄' },
  n: { word: 'nalle', emoji: '🧸' },
  t: { word: 'tähti', emoji: '⭐' },
  l: { word: 'lintu', emoji: '🐦' },
  m: { word: 'mansikka', emoji: '🍓' },
  k: { word: 'kissa', emoji: '🐱' },
  p: { word: 'pallo', emoji: '⚽' },
  r: { word: 'raketti', emoji: '🚀' },
  v: { word: 'vene', emoji: '⛵' },
  h: { word: 'hiiri', emoji: '🐭' },
  j: { word: 'juna', emoji: '🚂' },
  ä: { word: 'ämpäri', emoji: '🪣' },
  ö: { word: 'ötökkä', emoji: '🐞' },
  y: { word: 'yö', emoji: '🌙' },
  d: { word: 'dinosaurus', emoji: '🦕' },
  g: { word: 'gorilla', emoji: '🦍' },
  b: { word: 'banaani', emoji: '🍌' },
  f: { word: 'flamingo', emoji: '🦩' },
  c: { word: 'croissant', emoji: '🥐' },
  w: { word: 'wokkipannu', emoji: '🍳' },
};

export const FI_RHYMES = [
  { target: { word: 'kukka', emoji: '🌸' }, match: { word: 'sukka', emoji: '🧦' }, distractors: [{ word: 'koira', emoji: '🐶' }, { word: 'omena', emoji: '🍎' }, { word: 'juna', emoji: '🚂' }] },
  { target: { word: 'talo', emoji: '🏠' }, match: { word: 'valo', emoji: '💡' }, distractors: [{ word: 'kissa', emoji: '🐱' }, { word: 'kala', emoji: '🐟' }, { word: 'puu', emoji: '🌳' }] },
  { target: { word: 'kala', emoji: '🐟' }, match: { word: 'pala', emoji: '🧩' }, distractors: [{ word: 'tähti', emoji: '⭐' }, { word: 'auto', emoji: '🚗' }, { word: 'nalle', emoji: '🧸' }] },
  { target: { word: 'juna', emoji: '🚂' }, match: { word: 'muna', emoji: '🥚' }, distractors: [{ word: 'sieni', emoji: '🍄' }, { word: 'lintu', emoji: '🐦' }, { word: 'pallo', emoji: '⚽' }] },
  { target: { word: 'kettu', emoji: '🦊' }, match: { word: 'lettu', emoji: '🥞' }, distractors: [{ word: 'kukka', emoji: '🌸' }, { word: 'vene', emoji: '⛵' }, { word: 'kuu', emoji: '🌙' }] },
  { target: { word: 'sieni', emoji: '🍄' }, match: { word: 'pieni', emoji: '🐜' }, distractors: [{ word: 'talo', emoji: '🏠' }, { word: 'koira', emoji: '🐶' }, { word: 'kakku', emoji: '🎂' }] },
];

export const FI_FIRST_SOUNDS = [
  { letter: 'a', cueWord: 'auto', cueEmoji: '🚗', match: { word: 'aurinko', emoji: '☀️' }, distractors: [{ word: 'kissa', emoji: '🐱' }, { word: 'pallo', emoji: '⚽' }, { word: 'juna', emoji: '🚂' }] },
  { letter: 'k', cueWord: 'koira', cueEmoji: '🐶', match: { word: 'kissa', emoji: '🐱' }, distractors: [{ word: 'aurinko', emoji: '☀️' }, { word: 'sieni', emoji: '🍄' }, { word: 'vene', emoji: '⛵' }] },
  { letter: 's', cueWord: 'sukka', cueEmoji: '🧦', match: { word: 'sieni', emoji: '🍄' }, distractors: [{ word: 'talo', emoji: '🏠' }, { word: 'pallo', emoji: '⚽' }, { word: 'omena', emoji: '🍎' }] },
  { letter: 'm', cueWord: 'muna', cueEmoji: '🥚', match: { word: 'mansikka', emoji: '🍓' }, distractors: [{ word: 'lintu', emoji: '🐦' }, { word: 'koira', emoji: '🐶' }, { word: 'hiiri', emoji: '🐭' }] },
  { letter: 'p', cueWord: 'puu', cueEmoji: '🌳', match: { word: 'pallo', emoji: '⚽' }, distractors: [{ word: 'nalle', emoji: '🧸' }, { word: 'kala', emoji: '🐟' }, { word: 'tähti', emoji: '⭐' }] },
  { letter: 'l', cueWord: 'lumi', cueEmoji: '❄️', match: { word: 'lintu', emoji: '🐦' }, distractors: [{ word: 'kukka', emoji: '🌸' }, { word: 'muna', emoji: '🥚' }, { word: 'auto', emoji: '🚗' }] },
];

export const FI_SYLLABLES = [
  { word: 'puu', emoji: '🌳', beats: 1 },
  { word: 'kuu', emoji: '🌙', beats: 1 },
  { word: 'talo', emoji: '🏠', beats: 2 },
  { word: 'kissa', emoji: '🐱', beats: 2 },
  { word: 'kala', emoji: '🐟', beats: 2 },
  { word: 'aurinko', emoji: '☀️', beats: 3 },
  { word: 'perhonen', emoji: '🦋', beats: 3 },
  { word: 'mansikka', emoji: '🍓', beats: 3 },
  { word: 'banaani', emoji: '🍌', beats: 3 },
  { word: 'dinosaurus', emoji: '🦕', beats: 4 },
];

interface FiWordSpec {
  word: string;
  emoji: string;
  tiles: Array<{ g: string; say: string }>;
}

const TWO_SYLLABLE_WORDS: FiWordSpec[] = [
  { word: 'kala', emoji: '🐟', tiles: [{ g: 'ka', say: 'ka' }, { g: 'la', say: 'la' }] },
  { word: 'talo', emoji: '🏠', tiles: [{ g: 'ta', say: 'ta' }, { g: 'lo', say: 'lo' }] },
  { word: 'juna', emoji: '🚂', tiles: [{ g: 'ju', say: 'ju' }, { g: 'na', say: 'na' }] },
  { word: 'muna', emoji: '🥚', tiles: [{ g: 'mu', say: 'mu' }, { g: 'na', say: 'na' }] },
  { word: 'kana', emoji: '🐔', tiles: [{ g: 'ka', say: 'ka' }, { g: 'na', say: 'na' }] },
  { word: 'mato', emoji: '🪱', tiles: [{ g: 'ma', say: 'ma' }, { g: 'to', say: 'to' }] },
  { word: 'vene', emoji: '⛵', tiles: [{ g: 've', say: 've' }, { g: 'ne', say: 'ne' }] },
  { word: 'poro', emoji: '🦌', tiles: [{ g: 'po', say: 'po' }, { g: 'ro', say: 'ro' }] },
  { word: 'nenä', emoji: '👃', tiles: [{ g: 'ne', say: 'ne' }, { g: 'nä', say: 'nä' }] },
  { word: 'sika', emoji: '🐷', tiles: [{ g: 'si', say: 'si' }, { g: 'ka', say: 'ka' }] },
];

const DIPHTHONG_WORDS: FiWordSpec[] = [
  { word: 'auto', emoji: '🚗', tiles: [{ g: 'au', say: 'au' }, { g: 'to', say: 'to' }] },
  { word: 'koira', emoji: '🐶', tiles: [{ g: 'koi', say: 'koi' }, { g: 'ra', say: 'ra' }] },
  { word: 'leipä', emoji: '🍞', tiles: [{ g: 'lei', say: 'lei' }, { g: 'pä', say: 'pä' }] },
  { word: 'tuoli', emoji: '🪑', tiles: [{ g: 'tuo', say: 'tuo' }, { g: 'li', say: 'li' }] },
  { word: 'sieni', emoji: '🍄', tiles: [{ g: 'sie', say: 'sie' }, { g: 'ni', say: 'ni' }] },
  { word: 'maito', emoji: '🥛', tiles: [{ g: 'mai', say: 'mai' }, { g: 'to', say: 'to' }] },
];

const DOUBLE_CONS_WORDS: FiWordSpec[] = [
  { word: 'kissa', emoji: '🐱', tiles: [{ g: 'kis', say: 'kis' }, { g: 'sa', say: 'sa' }] },
  { word: 'kukka', emoji: '🌸', tiles: [{ g: 'kuk', say: 'kuk' }, { g: 'ka', say: 'ka' }] },
  { word: 'pallo', emoji: '⚽', tiles: [{ g: 'pal', say: 'pal' }, { g: 'lo', say: 'lo' }] },
  { word: 'kettu', emoji: '🦊', tiles: [{ g: 'ket', say: 'ket' }, { g: 'tu', say: 'tu' }] },
  { word: 'nalle', emoji: '🧸', tiles: [{ g: 'nal', say: 'nal' }, { g: 'le', say: 'le' }] },
  { word: 'hattu', emoji: '🎩', tiles: [{ g: 'hat', say: 'hat' }, { g: 'tu', say: 'tu' }] },
  { word: 'kakku', emoji: '🎂', tiles: [{ g: 'kak', say: 'kak' }, { g: 'ku', say: 'ku' }] },
];

const LONG_VOWEL_WORDS: FiWordSpec[] = [
  { word: 'hiiri', emoji: '🐭', tiles: [{ g: 'hii', say: 'hii' }, { g: 'ri', say: 'ri' }] },
  { word: 'tuuli', emoji: '💨', tiles: [{ g: 'tuu', say: 'tuu' }, { g: 'li', say: 'li' }] },
  { word: 'saari', emoji: '🏝️', tiles: [{ g: 'saa', say: 'saa' }, { g: 'ri', say: 'ri' }] },
  { word: 'kaali', emoji: '🥬', tiles: [{ g: 'kaa', say: 'kaa' }, { g: 'li', say: 'li' }] },
  { word: 'uuni', emoji: '🔥', tiles: [{ g: 'uu', say: 'uu' }, { g: 'ni', say: 'ni' }] },
  { word: 'ruusu', emoji: '🌹', tiles: [{ g: 'ruu', say: 'ruu' }, { g: 'su', say: 'su' }] },
];

const THREE_SYLLABLE_WORDS: FiWordSpec[] = [
  { word: 'aurinko', emoji: '☀️', tiles: [{ g: 'au', say: 'au' }, { g: 'rin', say: 'rin' }, { g: 'ko', say: 'ko' }] },
  { word: 'mansikka', emoji: '🍓', tiles: [{ g: 'man', say: 'man' }, { g: 'sik', say: 'sik' }, { g: 'ka', say: 'ka' }] },
  { word: 'perhonen', emoji: '🦋', tiles: [{ g: 'per', say: 'per' }, { g: 'ho', say: 'ho' }, { g: 'nen', say: 'nen' }] },
  { word: 'banaani', emoji: '🍌', tiles: [{ g: 'ba', say: 'ba' }, { g: 'naa', say: 'naa' }, { g: 'ni', say: 'ni' }] },
  { word: 'omena', emoji: '🍎', tiles: [{ g: 'o', say: 'o' }, { g: 'me', say: 'me' }, { g: 'na', say: 'na' }] },
  { word: 'kameli', emoji: '🐪', tiles: [{ g: 'ka', say: 'ka' }, { g: 'me', say: 'me' }, { g: 'li', say: 'li' }] },
];

const CLUSTER_WORDS: FiWordSpec[] = [
  { word: 'tähti', emoji: '⭐', tiles: [{ g: 'täh', say: 'täh' }, { g: 'ti', say: 'ti' }] },
  { word: 'lintu', emoji: '🐦', tiles: [{ g: 'lin', say: 'lin' }, { g: 'tu', say: 'tu' }] },
  { word: 'lamppu', emoji: '💡', tiles: [{ g: 'lamp', say: 'lamp' }, { g: 'pu', say: 'pu' }] },
  { word: 'karhu', emoji: '🐻', tiles: [{ g: 'kar', say: 'kar' }, { g: 'hu', say: 'hu' }] },
  { word: 'pilvi', emoji: '☁️', tiles: [{ g: 'pil', say: 'pil' }, { g: 'vi', say: 'vi' }] },
  { word: 'sormi', emoji: '☝️', tiles: [{ g: 'sor', say: 'sor' }, { g: 'mi', say: 'mi' }] },
];

// Missing-letter orthographic writing specs (Connects letter drawing directly to real words!)
export const MISSING_LETTER_WORDS: Record<string, { word: string; mask: string; emoji: string }> = {
  a: { word: 'aurinko', mask: '_URINKO', emoji: '☀️' },
  i: { word: 'ilmapallo', mask: '_LMAPALLO', emoji: '🎈' },
  o: { word: 'omena', mask: '_MENA', emoji: '🍎' },
  u: { word: 'uuni', mask: '_UNI', emoji: '🔥' },
  e: { word: 'elefantti', mask: '_LEFANTTI', emoji: '🐘' },
  s: { word: 'sieni', mask: '_IENI', emoji: '🍄' },
  n: { word: 'nalle', mask: '_ALLE', emoji: '🧸' },
  t: { word: 'talo', mask: '_ALO', emoji: '🏠' },
  l: { word: 'lintu', mask: '_INTU', emoji: '🐦' },
  m: { word: 'mansikka', mask: '_ANSIKKA', emoji: '🍓' },
  k: { word: 'kissa', mask: '_ISSA', emoji: '🐱' },
  p: { word: 'pallo', mask: '_ALLO', emoji: '⚽' },
  r: { word: 'raketti', mask: '_AKETTI', emoji: '🚀' },
  v: { word: 'vene', mask: '_ENE', emoji: '⛵' },
  h: { word: 'hiiri', mask: '_IIRI', emoji: '🐭' },
  j: { word: 'juna', mask: '_UNA', emoji: '🚂' },
  ä: { word: 'ämpäri', mask: '_MPÄRI', emoji: '🪣' },
  ö: { word: 'ötökkä', mask: '_TÖKKÄ', emoji: '🐞' },
  y: { word: 'yö', mask: '_Ö', emoji: '🌙' },
};

const SPELL_WRITE_ITEMS = [
  { glyph: 'K', word: 'kissa', mask: '_ISSA', emoji: '🐱' },
  { glyph: 'T', word: 'talo', mask: '_ALO', emoji: '🏠' },
  { glyph: 'K', word: 'kala', mask: '_ALA', emoji: '🐟' },
  { glyph: 'P', word: 'pallo', mask: '_ALLO', emoji: '⚽' },
  { glyph: 'J', word: 'juna', mask: '_UNA', emoji: '🚂' },
  { glyph: 'V', word: 'vene', mask: '_ENE', emoji: '⛵' },
  { glyph: 'S', word: 'sieni', mask: '_IENI', emoji: '🍄' },
  { glyph: 'N', word: 'nalle', mask: '_ALLE', emoji: '🧸' },
  { glyph: 'L', word: 'lintu', mask: '_INTU', emoji: '🐦' },
  { glyph: 'M', word: 'mato', mask: '_ATO', emoji: '🪱' },
  { glyph: 'H', word: 'hiiri', mask: '_IIRI', emoji: '🐭' },
];

function makeLetterSetChallenge(
  skillId: string,
  letters: string[],
  difficulty: 1 | 2 | 3,
  preferredModality?: Modality,
  confusionContrast?: { expected: string; distractor: string }
): Challenge {
  const hasConfusionTarget =
    Boolean(confusionContrast) && letters.includes(confusionContrast!.expected);
  const target = hasConfusionTarget ? confusionContrast!.expected : pick(letters);
  const info = FI_LETTERS[target];
  const upper = target.toUpperCase();

  // Karin James fMRI-backed Freehand Letter Drawing (+ Missing-Letter Orthographic Writing!)
  if (preferredModality === 'write') {
    const missingSpec = MISSING_LETTER_WORDS[target];
    if (missingSpec && (difficulty >= 2 || Math.random() < 0.5)) {
      return {
        id: uid(skillId),
        skillId,
        modality: 'write',
        kind: 'writing',
        targetGlyph: upper,
        contextEmoji: missingSpec.emoji,
        contextWord: missingSpec.word,
        wordMask: missingSpec.mask,
        speakAudio: `Piirrä puuttuva kirjain: ${missingSpec.word}!`,
        prompt: 'Piirrä puuttuva kirjain!',
        spokenPrompt: `Piirrä puuttuva kirjain: ${missingSpec.word}!`,
        hint: `Kirjain ${upper}`,
        explanation: `${missingSpec.word}!`,
      };
    }

    return {
      id: uid(skillId),
      skillId,
      modality: 'write',
      kind: 'writing',
      targetGlyph: upper,
      contextEmoji: info.emoji,
      contextWord: info.word,
      speakAudio: `Piirrä kirjain ${upper}!`,
      prompt: `Piirrä ${upper}`,
      spokenPrompt: `Piirrä kirjain ${upper}!`,
      hint: `Kirjain ${upper}`,
      explanation: `${info.word}!`,
    };
  }

  // Adaptive choice count (Ekapeli research: start with 3, scale to 4; inject confusion contrast!)
  const choiceCount = difficulty === 1 ? 3 : 4;
  const distractorPool = letters.filter((l) => l !== target);
  const pinnedDistractor =
    hasConfusionTarget &&
    confusionContrast!.distractor !== target &&
    distractorPool.includes(confusionContrast!.distractor)
      ? confusionContrast!.distractor
      : null;

  const restDistractors = shuffle(
    distractorPool.filter((l) => l !== pinnedDistractor)
  ).slice(0, choiceCount - 1 - (pinnedDistractor ? 1 : 0));
  const distractors = pinnedDistractor
    ? [pinnedDistractor, ...restDistractors]
    : restDistractors;

  const choices = shuffle([target, ...distractors]).map((l) => ({
    id: l,
    label: l.toUpperCase(),
    sublabel: l,
    speakText: `Kirjain ${l.toUpperCase()}`,
  }));

  return {
    id: uid(skillId),
    skillId,
    modality: 'recognize',
    kind: 'choice',
    visualBadge: info.emoji,
    audioWord: info.word,
    prompt: 'Mikä kirjain?',
    spokenPrompt: `Millä kirjaimella alkaa sana ${info.word}?`,
    choices,
    answerId: target,
    hint: `Kirjain ${upper}`,
    explanation: `${info.word}!`,
  };
}

function makeBlendFromPool(skillId: string, pool: FiWordSpec[], difficulty: 1 | 2 | 3 = 2): Challenge {
  const item = pick(pool);
  const choiceCount = difficulty === 1 ? 2 : difficulty === 2 ? 3 : 4;
  const distractors = shuffle(pool.filter((w) => w.word !== item.word)).slice(0, choiceCount - 1);
  const choices = shuffle([item, ...distractors]).map((w) => ({
    id: w.word,
    word: w.word,
    emoji: w.emoji,
  }));

  return {
    id: uid(skillId),
    skillId,
    modality: 'blend',
    kind: 'phonics-blend',
    tiles: item.tiles.map((t) => ({ grapheme: t.g, phonemeSpeak: t.say })),
    targetWord: item.word,
    choices,
    answerId: item.word,
    prompt: 'Liu’uta ja löydä kuva!',
    spokenPrompt: 'Liu’uta sormea palojen yli ja löydä oikea kuva!',
    hint: `${item.word}!`,
    explanation: `${item.word}!`,
  };
}

function makeBuildFromPool(skillId: string, pool: FiWordSpec[], distractorSyllables: string[]): Challenge {
  const item = pick(pool);
  const needed = item.tiles.map((t) => t.g);
  const extras = shuffle(distractorSyllables.filter((g) => !needed.includes(g))).slice(0, 3);
  const bankTiles = shuffle([
    ...item.tiles.map((t, idx) => ({ id: `sol-${idx}-${t.g}`, grapheme: t.g, phonemeSpeak: t.say })),
    ...extras.map((g, idx) => ({ id: `ext-${idx}-${g}`, grapheme: g, phonemeSpeak: g })),
  ]);

  return {
    id: uid(skillId),
    skillId,
    modality: 'build',
    kind: 'phonics-build',
    targetWord: item.word,
    emoji: item.emoji,
    speakWord: item.word,
    solutionTiles: needed,
    bankTiles,
    prompt: 'Rakenna sana!',
    spokenPrompt: `Rakenna sana ${item.word}!`,
    hint: `${item.word}!`,
    explanation: `${item.word}!`,
  };
}

export function generateReadingChallenge(
  skillId: string,
  difficulty: 1 | 2 | 3,
  preferredModality?: Modality,
  confusionContrast?: { expected: string; distractor: string }
): Challenge {
  switch (skillId) {
    case 'r-rhymes': {
      const item = pick(FI_RHYMES);
      const choices = shuffle([item.match, ...item.distractors.slice(0, 3)]).map((c) => ({
        id: c.word,
        label: '',
        emoji: c.emoji,
        speakText: c.word,
      }));
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'choice',
        visualBadge: item.target.emoji,
        audioWord: item.target.word,
        prompt: 'Mikä rimmaa?',
        spokenPrompt: `Mikä rimmaa sanan ${item.target.word} kanssa?`,
        choices,
        answerId: item.match.word,
        hint: `${item.target.word} ja ${item.match.word}!`,
        explanation: `${item.target.word} ja ${item.match.word}!`,
      };
    }

    case 'r-first-sound': {
      const item = pick(FI_FIRST_SOUNDS);
      const choices = shuffle([item.match, ...item.distractors.slice(0, 3)]).map((c) => ({
        id: c.word,
        label: '',
        emoji: c.emoji,
        speakText: c.word,
      }));
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'choice',
        visualBadge: `${item.cueEmoji} ${item.letter.toUpperCase()}`,
        audioWord: item.cueWord,
        prompt: 'Mikä alkaa samalla tavalla?',
        spokenPrompt: `Mikä kuva alkaa samalla äänteellä kuin ${item.cueWord}?`,
        choices,
        answerId: item.match.word,
        hint: `${item.cueWord} ja ${item.match.word}!`,
        explanation: `${item.cueWord} ja ${item.match.word}!`,
      };
    }

    case 'r-syllables': {
      const item = pick(FI_SYLLABLES);
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'choice',
        visualBadge: item.emoji,
        audioWord: item.word,
        prompt: 'Montako tavua?',
        spokenPrompt: `Taputa sana ${item.word}. Montako tavua siinä on?`,
        choices: [1, 2, 3, 4].map((n) => ({
          id: String(n),
          label: String(n),
          emoji: '🥁'.repeat(n),
        })),
        answerId: String(item.beats),
        hint: `${item.beats} ${item.beats === 1 ? 'tavu' : 'tavua'}!`,
        explanation: `${item.beats} ${item.beats === 1 ? 'tavu' : 'tavua'}!`,
      };
    }

    case 'r-satpin':
      return makeLetterSetChallenge(skillId, ['a', 'i', 'o', 'u', 'e'], difficulty, preferredModality, confusionContrast);
    case 'r-mdgock':
      return makeLetterSetChallenge(skillId, ['s', 'n', 't', 'l', 'm', 'k'], difficulty, preferredModality, confusionContrast);
    case 'r-eurhb':
      return makeLetterSetChallenge(skillId, ['p', 'r', 'v', 'h', 'j', 'ä', 'ö', 'y'], difficulty, preferredModality, confusionContrast);
    case 'r-vwxyz':
      return makeLetterSetChallenge(skillId, ['d', 'g', 'b', 'f', 'c', 'w'], difficulty, preferredModality, confusionContrast);

    case 'r-cvc-blend':
      return preferredModality === 'build'
        ? makeBuildFromPool(skillId, TWO_SYLLABLE_WORDS, ['sa', 'mi', 'ko', 'pu', 'li', 'no'])
        : makeBlendFromPool(skillId, TWO_SYLLABLE_WORDS, difficulty);

    case 'r-cvc-spell': {
      if (preferredModality === 'write') {
        const spec = pick(SPELL_WRITE_ITEMS);
        return {
          id: uid(skillId),
          skillId,
          modality: 'write',
          kind: 'writing',
          targetGlyph: spec.glyph,
          contextEmoji: spec.emoji,
          contextWord: spec.word,
          wordMask: spec.mask,
          speakAudio: `Piirrä puuttuva kirjain: ${spec.word}!`,
          prompt: 'Piirrä puuttuva kirjain!',
          spokenPrompt: `Piirrä puuttuva kirjain: ${spec.word}!`,
          hint: `Kirjain ${spec.glyph}`,
          explanation: `${spec.word}!`,
        };
      }
      return makeBuildFromPool(skillId, TWO_SYLLABLE_WORDS, ['sa', 'mi', 'ko', 'pu', 'li', 'no']);
    }

    case 'r-short-vowels': {
      const pairs = [
        { target: { word: 'tuli', emoji: '🔥' }, opts: ['tuli', 'tuuli', 'tulli'] },
        { target: { word: 'tuuli', emoji: '💨' }, opts: ['tuli', 'tuuli', 'tulli'] },
        { target: { word: 'mato', emoji: '🪱' }, opts: ['mato', 'matto', 'maata'] },
        { target: { word: 'matto', emoji: '🧶' }, opts: ['mato', 'matto', 'maata'] },
        { target: { word: 'kukka', emoji: '🌸' }, opts: ['kuka', 'kukka', 'kukko'] },
        { target: { word: 'sika', emoji: '🐷' }, opts: ['sika', 'siika', 'siipi'] },
        { target: { word: 'kissa', emoji: '🐱' }, opts: ['kisa', 'kissa', 'kassa'] },
        { target: { word: 'pallo', emoji: '⚽' }, opts: ['palo', 'pallo', 'paalu'] },
        { target: { word: 'takka', emoji: '🪵' }, opts: ['taka', 'takka', 'taakka'] },
        { target: { word: 'katto', emoji: '🏠' }, opts: ['kato', 'katto', 'kaato'] },
        { target: { word: 'sataa', emoji: '🌧️' }, opts: ['sata', 'sataa', 'saata'] },
        { target: { word: 'muta', emoji: '🟤' }, opts: ['muta', 'mutta', 'muuta'] },
      ];
      const matched = confusionContrast
        ? pairs.find((p) => p.target.word === confusionContrast.expected)
        : undefined;
      const item = matched ?? pick(pairs);
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'choice',
        visualBadge: item.target.emoji,
        audioWord: item.target.word,
        prompt: 'Kumpi sana?',
        spokenPrompt: `Etsi sana ${item.target.word}!`,
        choices: shuffle(item.opts).map((w) => ({ id: w, label: w, speakText: w })),
        answerId: item.target.word,
        hint: `${item.target.word}!`,
        explanation: `${item.target.word}!`,
      };
    }

    case 'r-digraphs':
      return preferredModality === 'build' || difficulty === 3
        ? makeBuildFromPool(skillId, DIPHTHONG_WORDS, ['au', 'oi', 'ei', 'uo', 'ka', 'ta'])
        : makeBlendFromPool(skillId, DIPHTHONG_WORDS, difficulty);

    case 'r-blends':
      return preferredModality === 'build' || difficulty === 3
        ? makeBuildFromPool(skillId, DOUBLE_CONS_WORDS, ['kis', 'pal', 'kuk', 'tu', 'sa', 'lo'])
        : makeBlendFromPool(skillId, DOUBLE_CONS_WORDS, difficulty);

    case 'r-magic-e':
      return preferredModality === 'build' || difficulty === 3
        ? makeBuildFromPool(skillId, LONG_VOWEL_WORDS, ['hii', 'tuu', 'saa', 'ri', 'li', 'ni'])
        : makeBlendFromPool(skillId, LONG_VOWEL_WORDS, difficulty);

    case 'r-vowel-teams':
      return preferredModality === 'build' || difficulty === 3
        ? makeBuildFromPool(skillId, THREE_SYLLABLE_WORDS, ['ko', 'na', 'la', 'si', 'pe'])
        : makeBlendFromPool(skillId, THREE_SYLLABLE_WORDS, difficulty);

    case 'r-r-controlled':
      return preferredModality === 'build' || difficulty === 3
        ? makeBuildFromPool(skillId, CLUSTER_WORDS, ['täh', 'lin', 'kar', 'pu', 'ti', 'vi'])
        : makeBlendFromPool(skillId, CLUSTER_WORDS, difficulty);

    case 'r-compounds': {
      const items = [
        { clue: '☃️ Lumi + ukko', speak: 'Rakenna yhdyssana lumiukko', p1: 'lumi', p2: 'ukko', o1: ['lumi', 'jää', 'sade'], o2: ['ukko', 'karhu', 'kaari'] },
        { clue: '🌈 Sateen + kaari', speak: 'Rakenna yhdyssana sateenkaari', p1: 'sateen', p2: 'kaari', o1: ['sateen', 'lumi', 'puu'], o2: ['kaari', 'tarha', 'kukka'] },
        { clue: '🐻‍❄️ Jää + karhu', speak: 'Rakenna yhdyssana jääkarhu', p1: 'jää', p2: 'karhu', o1: ['jää', 'lumi', 'vesi'], o2: ['karhu', 'ukko', 'kala'] },
        { clue: '🌻 Auringon + kukka', speak: 'Rakenna yhdyssana auringonkukka', p1: 'auringon', p2: 'kukka', o1: ['auringon', 'kuun', 'sateen'], o2: ['kukka', 'valo', 'kaari'] },
        { clue: '🏡 Puu + tarha', speak: 'Rakenna yhdyssana puutarha', p1: 'puu', p2: 'tarha', o1: ['puu', 'kivi', 'vesi'], o2: ['tarha', 'talo', 'metsä'] },
      ];
      const item = pick(items);
      const word = `${item.p1}${item.p2}`;
      return {
        id: uid(skillId),
        skillId,
        modality: 'build',
        kind: 'morpheme-snap',
        clue: item.clue,
        slots: ['part1', 'part2'],
        solution: [item.p1, item.p2],
        optionsPerSlot: [shuffle(item.o1), shuffle(item.o2)],
        resultingWord: word,
        prompt: 'Yhdistä sanat!',
        spokenPrompt: item.speak,
        hint: `${word}!`,
        explanation: `${word}!`,
      };
    }

    case 'r-syllable-split': {
      const items = [
        { word: 'kissa', correct: 'kis · sa', wrongs: ['ki · ssa', 'kiss · a', 'k · issa'] },
        { word: 'talo', correct: 'ta · lo', wrongs: ['tal · o', 't · alo', 'ta · l · o'] },
        { word: 'aurinko', correct: 'au · rin · ko', wrongs: ['a · urin · ko', 'aur · in · ko', 'au · ri · nko'] },
        { word: 'mansikka', correct: 'man · sik · ka', wrongs: ['ma · nsik · ka', 'mans · ik · ka', 'man · si · kka'] },
        { word: 'koira', correct: 'koi · ra', wrongs: ['ko · ira', 'koir · a', 'k · oira'] },
      ];
      const item = pick(items);
      return {
        id: uid(skillId),
        skillId,
        modality: 'recognize',
        kind: 'choice',
        visualBadge: item.word,
        audioWord: item.word,
        prompt: 'Miten sana tavutetaan?',
        spokenPrompt: `Miten sana ${item.word} tavutetaan?`,
        choices: shuffle([item.correct, ...item.wrongs]).map((s) => ({ id: s, label: s })),
        answerId: item.correct,
        hint: 'Sano sana hitaasti tavuittain.',
        explanation: `${item.word}!`,
      };
    }

    case 'r-prefixes': {
      const items = [
        { clue: '🏠 Talon sisällä', speak: 'Olet talon sisällä. Miten sanotaan?', pre: 'talo', root: '-ssa', word: 'talossa', o1: ['talo', 'metsä', 'koulu'], o2: ['-ssa', '-sta', '-lle'] },
        { clue: '🌲 Pois metsän sisältä', speak: 'Tulet pois metsän sisältä. Miten sanotaan?', pre: 'metsä', root: '-stä', word: 'metsästä', o1: ['metsä', 'talo', 'piha'], o2: ['-stä', '-ssä', '-llä'] },
        { clue: '🌳 Metsän sisällä', speak: 'Olet metsän sisällä. Miten sanotaan?', pre: 'metsä', root: '-ssä', word: 'metsässä', o1: ['metsä', 'talo', 'piha'], o2: ['-ssä', '-stä', '-llä'] },
        { clue: '🎒 Koulun sisällä', speak: 'Olet koulun sisällä. Miten sanotaan?', pre: 'koulu', root: '-ssa', word: 'koulussa', o1: ['koulu', 'talo', 'piha'], o2: ['-ssa', '-sta', '-lle'] },
        { clue: '☀️ Ulkona pihan puolella', speak: 'Kissa on pihan puolella. Miten sanotaan?', pre: 'piha', root: '-lla', word: 'pihalla', o1: ['piha', 'koulu', 'talo'], o2: ['-lla', '-lta', '-lle'] },
      ];
      const item = pick(items);
      return {
        id: uid(skillId),
        skillId,
        modality: 'build',
        kind: 'morpheme-snap',
        clue: item.clue,
        slots: ['part1', 'part2'],
        solution: [item.pre, item.root],
        optionsPerSlot: [shuffle(item.o1), shuffle(item.o2)],
        resultingWord: item.word,
        prompt: 'Valitse oikea pääte!',
        spokenPrompt: item.speak,
        hint: `${item.word}!`,
        explanation: `${item.word}!`,
      };
    }

    case 'r-suffixes': {
      const items = [
        { clue: '📚 Paikka täynnä kirjoja', speak: 'Mikä on paikka, jossa on paljon kirjoja?', root: 'kirja', suf: '-sto', word: 'kirjasto', o1: ['kirja', 'metsä', 'puu'], o2: ['-sto', '-inen', '-uri'] },
        { clue: '😊 Täynnä iloa', speak: 'Mikä sana tarkoittaa täynnä iloa?', root: 'ilo', suf: '-inen', word: 'iloinen', o1: ['ilo', 'valo', 'suru'], o2: ['-inen', '-sto', '-ton'] },
        { clue: '☀️ Täynnä valoa', speak: 'Mikä sana tarkoittaa täynnä valoa?', root: 'valo', suf: '-isa', word: 'valoisa', o1: ['valo', 'ilo', 'lumi'], o2: ['-isa', '-sto', '-uri'] },
      ];
      const item = pick(items);
      return {
        id: uid(skillId),
        skillId,
        modality: 'build',
        kind: 'morpheme-snap',
        clue: item.clue,
        slots: ['root', 'suffix'],
        solution: [item.root, item.suf],
        optionsPerSlot: [shuffle(item.o1), shuffle(item.o2)],
        resultingWord: item.word,
        prompt: 'Rakenna uusi sana!',
        spokenPrompt: item.speak,
        hint: `${item.word}!`,
        explanation: `${item.word}!`,
      };
    }

    case 'r-roots':
    default: {
      const items = [
        { clue: '🤝 Hyvä ja mukava ystävä', speak: 'Rakenna sana ystävällinen', sol: ['ystävä', '-lli-', '-nen'], opts: [['ystävä', 'kirja', 'ilo'], ['-lli-', '-sto-', '-ton-'], ['-nen', '-ssa', '-lle']], word: 'ystävällinen' },
        { clue: '🏠 Oma koti + talo', speak: 'Rakenna sana kotitalo', sol: ['koti', 'talo'], opts: [['koti', 'lumi', 'puu'], ['talo', 'ukko', 'karhu']], word: 'kotitalo' },
        { clue: '❄️ Lumi + hiutale', speak: 'Rakenna sana lumihiutale', sol: ['lumi', 'hiutale'], opts: [['lumi', 'jää', 'sade'], ['hiutale', 'ukko', 'talo']], word: 'lumihiutale' },
      ];
      const item = pick(items);
      return {
        id: uid(skillId),
        skillId,
        modality: 'build',
        kind: 'morpheme-snap',
        clue: item.clue,
        slots: item.sol.length === 3 ? ['prefix', 'root', 'suffix'] : ['part1', 'part2'],
        solution: item.sol,
        optionsPerSlot: item.opts.map((o) => shuffle(o)),
        resultingWord: item.word,
        prompt: 'Rakenna sana osista!',
        spokenPrompt: item.speak,
        hint: `${item.word}!`,
        explanation: `${item.word}!`,
      };
    }
  }
}
