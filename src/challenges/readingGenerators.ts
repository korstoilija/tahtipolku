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

export interface WordSpinnerFamily {
  rime: string;
  onsets: string[];
  wordMeanings: Record<string, string>;
}

export const WORD_SPINNER_FAMILIES: WordSpinnerFamily[] = [
  { rime: 'alo', onsets: ['t', 'v', 'p'], wordMeanings: { talo: '🏠', valo: '💡', palo: '🔥' } },
  { rime: 'ala', onsets: ['k', 'p'], wordMeanings: { kala: '🐟', pala: '🧩' } },
  { rime: 'una', onsets: ['j', 'm'], wordMeanings: { juna: '🚂', muna: '🥚' } },
  { rime: 'ukka', onsets: ['k', 's'], wordMeanings: { kukka: '🌸', sukka: '🧦' } },
  { rime: 'ettu', onsets: ['k', 'l'], wordMeanings: { kettu: '🦊', lettu: '🥞' } },
  { rime: 'ato', onsets: ['m', 'k'], wordMeanings: { mato: '🪱', kato: '👀' } },
];

export function makeWordSpinnerChallenge(skillId: string): Challenge {
  const family = pick(WORD_SPINNER_FAMILIES);
  const targetIdx = Math.floor(Math.random() * family.onsets.length);
  const targetWord = `${family.onsets[targetIdx]}${family.rime}`;
  const targetEmoji = family.wordMeanings[targetWord];
  const otherIndices = family.onsets
    .map((_, idx) => idx)
    .filter((idx) => idx !== targetIdx);
  const initialIndex = pick(otherIndices);

  return {
    id: uid(skillId),
    skillId,
    modality: 'blend',
    kind: 'word-spinner',
    rime: family.rime,
    onsets: family.onsets,
    initialIndex,
    wordMeanings: family.wordMeanings,
    targetWord,
    targetEmoji,
    prompt: 'Pyöritä oikea sana!',
    spokenPrompt: `Pyöritä kirjainkiekkoa ja tee sana ${targetWord}!`,
    hint: `${targetWord}!`,
    explanation: `${targetWord}!`,
  };
}

export const FI_FIRST_SOUNDS = [
  { letter: 'a', cueWord: 'auto', cueEmoji: '🚗', match: { word: 'aurinko', emoji: '☀️' }, distractors: [{ word: 'kissa', emoji: '🐱' }, { word: 'pallo', emoji: '⚽' }, { word: 'juna', emoji: '🚂' }] },
  { letter: 'k', cueWord: 'koira', cueEmoji: '🐶', match: { word: 'kissa', emoji: '🐱' }, distractors: [{ word: 'aurinko', emoji: '☀️' }, { word: 'sieni', emoji: '🍄' }, { word: 'vene', emoji: '⛵' }] },
  { letter: 's', cueWord: 'sukka', cueEmoji: '🧦', match: { word: 'sieni', emoji: '🍄' }, distractors: [{ word: 'talo', emoji: '🏠' }, { word: 'pallo', emoji: '⚽' }, { word: 'omena', emoji: '🍎' }] },
  { letter: 'm', cueWord: 'muna', cueEmoji: '🥚', match: { word: 'mansikka', emoji: '🍓' }, distractors: [{ word: 'lintu', emoji: '🐦' }, { word: 'koira', emoji: '🐶' }, { word: 'hiiri', emoji: '🐭' }] },
  { letter: 'p', cueWord: 'puu', cueEmoji: '🌳', match: { word: 'pallo', emoji: '⚽' }, distractors: [{ word: 'nalle', emoji: '🧸' }, { word: 'kala', emoji: '🐟' }, { word: 'tähti', emoji: '⭐' }] },
  { letter: 'l', cueWord: 'lumi', cueEmoji: '❄️', match: { word: 'lintu', emoji: '🐦' }, distractors: [{ word: 'kukka', emoji: '🌸' }, { word: 'muna', emoji: '🥚' }, { word: 'auto', emoji: '🚗' }] },
];

export const FI_SYLLABLES: Array<{
  word: string;
  emoji: string;
  syllables: string[];
  beats: number;
}> = [
  { word: 'puu', emoji: '🌳', syllables: ['puu'], beats: 1 },
  { word: 'kuu', emoji: '🌙', syllables: ['kuu'], beats: 1 },
  { word: 'talo', emoji: '🏠', syllables: ['ta', 'lo'], beats: 2 },
  { word: 'kissa', emoji: '🐱', syllables: ['kis', 'sa'], beats: 2 },
  { word: 'kala', emoji: '🐟', syllables: ['ka', 'la'], beats: 2 },
  { word: 'aurinko', emoji: '☀️', syllables: ['au', 'rin', 'ko'], beats: 3 },
  { word: 'perhonen', emoji: '🦋', syllables: ['per', 'ho', 'nen'], beats: 3 },
  { word: 'mansikka', emoji: '🍓', syllables: ['man', 'sik', 'ka'], beats: 3 },
  { word: 'banaani', emoji: '🍌', syllables: ['ba', 'naa', 'ni'], beats: 3 },
  { word: 'dinosaurus', emoji: '🦕', syllables: ['di', 'no', 'sau', 'rus'], beats: 4 },
];

export const SYLLABLE_SLICE_ITEMS: Array<{
  word: string;
  emoji: string;
  syllables: string[];
}> = [
  { word: 'kissa', emoji: '🐱', syllables: ['kis', 'sa'] },
  { word: 'talo', emoji: '🏠', syllables: ['ta', 'lo'] },
  { word: 'aurinko', emoji: '☀️', syllables: ['au', 'rin', 'ko'] },
  { word: 'mansikka', emoji: '🍓', syllables: ['man', 'sik', 'ka'] },
  { word: 'koira', emoji: '🐶', syllables: ['koi', 'ra'] },
  { word: 'perhonen', emoji: '🦋', syllables: ['per', 'ho', 'nen'] },
  { word: 'banaani', emoji: '🍌', syllables: ['ba', 'naa', 'ni'] },
  { word: 'pallo', emoji: '⚽', syllables: ['pal', 'lo'] },
  { word: 'kukka', emoji: '🌸', syllables: ['kuk', 'ka'] },
  { word: 'lintu', emoji: '🐦', syllables: ['lin', 'tu'] },
];

export interface PhonemeStretchSpec {
  targetWord: string;
  targetEmoji: string;
  slots: Array<{ base: string; stretched: string; canStretch: boolean; targetStretched: boolean }>;
  wordMeanings: Record<string, string>;
}

// 10 authentic Finnish phonemic quantity contrast sets (short vs long vowel & consonant!)
export const PHONEME_STRETCH_ITEMS: PhonemeStretchSpec[] = [
  {
    targetWord: 'tuli',
    targetEmoji: '🔥',
    slots: [
      { base: 't', stretched: 't', canStretch: false, targetStretched: false },
      { base: 'u', stretched: 'uu', canStretch: true, targetStretched: false },
      { base: 'l', stretched: 'll', canStretch: true, targetStretched: false },
      { base: 'i', stretched: 'i', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { tuli: '🔥', tuuli: '💨', tulli: '🏛️' },
  },
  {
    targetWord: 'tuuli',
    targetEmoji: '💨',
    slots: [
      { base: 't', stretched: 't', canStretch: false, targetStretched: false },
      { base: 'u', stretched: 'uu', canStretch: true, targetStretched: true },
      { base: 'l', stretched: 'll', canStretch: true, targetStretched: false },
      { base: 'i', stretched: 'i', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { tuli: '🔥', tuuli: '💨', tulli: '🏛️' },
  },
  {
    targetWord: 'mato',
    targetEmoji: '🪱',
    slots: [
      { base: 'm', stretched: 'm', canStretch: false, targetStretched: false },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
      { base: 't', stretched: 'tt', canStretch: true, targetStretched: false },
      { base: 'o', stretched: 'o', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { mato: '🪱', matto: '🧶' },
  },
  {
    targetWord: 'matto',
    targetEmoji: '🧶',
    slots: [
      { base: 'm', stretched: 'm', canStretch: false, targetStretched: false },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
      { base: 't', stretched: 'tt', canStretch: true, targetStretched: true },
      { base: 'o', stretched: 'o', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { mato: '🪱', matto: '🧶' },
  },
  {
    targetWord: 'kukka',
    targetEmoji: '🌸',
    slots: [
      { base: 'k', stretched: 'k', canStretch: false, targetStretched: false },
      { base: 'u', stretched: 'u', canStretch: false, targetStretched: false },
      { base: 'k', stretched: 'kk', canStretch: true, targetStretched: true },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { kuka: '❓', kukka: '🌸' },
  },
  {
    targetWord: 'sika',
    targetEmoji: '🐷',
    slots: [
      { base: 's', stretched: 's', canStretch: false, targetStretched: false },
      { base: 'i', stretched: 'ii', canStretch: true, targetStretched: false },
      { base: 'k', stretched: 'k', canStretch: false, targetStretched: false },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { sika: '🐷', siika: '🐟' },
  },
  {
    targetWord: 'siika',
    targetEmoji: '🐟',
    slots: [
      { base: 's', stretched: 's', canStretch: false, targetStretched: false },
      { base: 'i', stretched: 'ii', canStretch: true, targetStretched: true },
      { base: 'k', stretched: 'k', canStretch: false, targetStretched: false },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { sika: '🐷', siika: '🐟' },
  },
  {
    targetWord: 'kissa',
    targetEmoji: '🐱',
    slots: [
      { base: 'k', stretched: 'k', canStretch: false, targetStretched: false },
      { base: 'i', stretched: 'i', canStretch: false, targetStretched: false },
      { base: 's', stretched: 'ss', canStretch: true, targetStretched: true },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { kisa: '🏁', kissa: '🐱' },
  },
  {
    targetWord: 'pallo',
    targetEmoji: '⚽',
    slots: [
      { base: 'p', stretched: 'p', canStretch: false, targetStretched: false },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
      { base: 'l', stretched: 'll', canStretch: true, targetStretched: true },
      { base: 'o', stretched: 'o', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { palo: '🔥', pallo: '⚽' },
  },
  {
    targetWord: 'takka',
    targetEmoji: '🪵',
    slots: [
      { base: 't', stretched: 't', canStretch: false, targetStretched: false },
      { base: 'a', stretched: 'aa', canStretch: true, targetStretched: false },
      { base: 'k', stretched: 'kk', canStretch: true, targetStretched: true },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { taka: '⬅️', takka: '🪵', taakka: '🎒' },
  },
  {
    targetWord: 'katto',
    targetEmoji: '🏠',
    slots: [
      { base: 'k', stretched: 'k', canStretch: false, targetStretched: false },
      { base: 'a', stretched: 'aa', canStretch: true, targetStretched: false },
      { base: 't', stretched: 'tt', canStretch: true, targetStretched: true },
      { base: 'o', stretched: 'o', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { kato: '🫥', katto: '🏠', kaato: '🎳' },
  },
  {
    targetWord: 'sataa',
    targetEmoji: '🌧️',
    slots: [
      { base: 's', stretched: 's', canStretch: false, targetStretched: false },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
      { base: 't', stretched: 't', canStretch: false, targetStretched: false },
      { base: 'a', stretched: 'aa', canStretch: true, targetStretched: true },
    ],
    wordMeanings: { sata: '💯', sataa: '🌧️' },
  },
  {
    targetWord: 'muta',
    targetEmoji: '🟤',
    slots: [
      { base: 'm', stretched: 'm', canStretch: false, targetStretched: false },
      { base: 'u', stretched: 'uu', canStretch: true, targetStretched: false },
      { base: 't', stretched: 'tt', canStretch: true, targetStretched: false },
      { base: 'a', stretched: 'a', canStretch: false, targetStretched: false },
    ],
    wordMeanings: { muta: '🟤', mutta: '☝️', muuta: '📦' },
  },
];

export interface DecodableSentenceSpec {
  id: string;
  skillGroup: 'r-vowel-teams' | 'r-r-controlled' | 'r-compounds';
  words: string[];
  fullSentence: string;
  answerScene: { id: string; sceneEmoji: string; label: string };
  distractors: Array<{ id: string; sceneEmoji: string; label: string }>;
}

export const DECODABLE_SENTENCES: DecodableSentenceSpec[] = [
  {
    id: 'kissa-syo-kalaa',
    skillGroup: 'r-vowel-teams',
    words: ['Kissa', 'syö', 'kalaa'],
    fullSentence: 'Kissa syö kalaa',
    answerScene: { id: 'kissa-kala', sceneEmoji: '🐱🐟', label: 'Kissa syö kalaa' },
    distractors: [
      { id: 'koira-luu', sceneEmoji: '🐶🦴', label: 'Koira syö luuta' },
      { id: 'kissa-uni', sceneEmoji: '🐱💤', label: 'Kissa nukkuu' },
    ],
  },
  {
    id: 'aurinko-paistaa',
    skillGroup: 'r-vowel-teams',
    words: ['Aurinko', 'paistaa'],
    fullSentence: 'Aurinko paistaa',
    answerScene: { id: 'aurinko', sceneEmoji: '☀️✨', label: 'Aurinko paistaa' },
    distractors: [
      { id: 'sade', sceneEmoji: '🌧️☔', label: 'Vettä sataa' },
      { id: 'kuu', sceneEmoji: '🌙⭐', label: 'Kuu loistaa' },
    ],
  },
  {
    id: 'pieni-hiiri-syo-omenaa',
    skillGroup: 'r-vowel-teams',
    words: ['Pieni', 'hiiri', 'syö', 'omenaa'],
    fullSentence: 'Pieni hiiri syö omenaa',
    answerScene: { id: 'hiiri-omena', sceneEmoji: '🐭🍎', label: 'Pieni hiiri syö omenaa' },
    distractors: [
      { id: 'kissa-kala', sceneEmoji: '🐱🐟', label: 'Kissa syö kalaa' },
      { id: 'kettu-kukka', sceneEmoji: '🦊🌸', label: 'Kettu näkee kukan' },
    ],
  },
  {
    id: 'perhonen-lentaa-kukkaan',
    skillGroup: 'r-vowel-teams',
    words: ['Perhonen', 'lentää', 'kukkaan'],
    fullSentence: 'Perhonen lentää kukkaan',
    answerScene: { id: 'perhonen-kukka', sceneEmoji: '🦋🌸', label: 'Perhonen lentää kukkaan' },
    distractors: [
      { id: 'otokka-lehti', sceneEmoji: '🐞🍃', label: 'Ötökkä lehdellä' },
      { id: 'lintu-talo', sceneEmoji: '🐦🏠', label: 'Lintu talolla' },
    ],
  },
  {
    id: 'koira-juoksee',
    skillGroup: 'r-r-controlled',
    words: ['Koira', 'juoksee'],
    fullSentence: 'Koira juoksee',
    answerScene: { id: 'koira-juoksu', sceneEmoji: '🐶💨', label: 'Koira juoksee' },
    distractors: [
      { id: 'karhu-uni', sceneEmoji: '🐻💤', label: 'Karhu nukkuu' },
      { id: 'kala-vesi', sceneEmoji: '🐟🌊', label: 'Kala ui' },
    ],
  },
  {
    id: 'lintu-lentaa',
    skillGroup: 'r-r-controlled',
    words: ['Lintu', 'lentää'],
    fullSentence: 'Lintu lentää',
    answerScene: { id: 'lintu-pilvi', sceneEmoji: '🐦☁️', label: 'Lintu lentää' },
    distractors: [
      { id: 'hiiri-omena', sceneEmoji: '🐭🍎', label: 'Hiiri syö' },
      { id: 'sammakko', sceneEmoji: '🐸💧', label: 'Sammakko hyppää' },
    ],
  },
  {
    id: 'kettu-nakee-kukan',
    skillGroup: 'r-r-controlled',
    words: ['Kettu', 'näkee', 'kukan'],
    fullSentence: 'Kettu näkee kukan',
    answerScene: { id: 'kettu-kukka', sceneEmoji: '🦊🌸', label: 'Kettu näkee kukan' },
    distractors: [
      { id: 'kettu-lettu', sceneEmoji: '🦊🥞', label: 'Kettu syö letun' },
      { id: 'perhonen', sceneEmoji: '🦋🌸', label: 'Perhonen lentää' },
    ],
  },
  {
    id: 'karhu-nukkuu-metsassa',
    skillGroup: 'r-r-controlled',
    words: ['Karhu', 'nukkuu', 'metsässä'],
    fullSentence: 'Karhu nukkuu metsässä',
    answerScene: { id: 'karhu-metsa', sceneEmoji: '🐻💤🌲', label: 'Karhu nukkuu metsässä' },
    distractors: [
      { id: 'koira-juoksu', sceneEmoji: '🐶💨', label: 'Koira juoksee' },
      { id: 'lumiukko', sceneEmoji: '☃️🏡', label: 'Lumiukko pihalla' },
    ],
  },
  {
    id: 'iso-juna-menee',
    skillGroup: 'r-compounds',
    words: ['Iso', 'juna', 'menee'],
    fullSentence: 'Iso juna menee',
    answerScene: { id: 'juna', sceneEmoji: '🚂💨', label: 'Iso juna menee' },
    distractors: [
      { id: 'vene', sceneEmoji: '⛵🌊', label: 'Vene kelluu' },
      { id: 'auto', sceneEmoji: '🚗🛑', label: 'Auto seisoo' },
    ],
  },
  {
    id: 'lumiukko-seisoo-pihalla',
    skillGroup: 'r-compounds',
    words: ['Lumiukko', 'seisoo', 'pihalla'],
    fullSentence: 'Lumiukko seisoo pihalla',
    answerScene: { id: 'lumiukko-piha', sceneEmoji: '☃️🏡', label: 'Lumiukko seisoo pihalla' },
    distractors: [
      { id: 'karhu-metsa', sceneEmoji: '🐻🌲', label: 'Karhu metsässä' },
      { id: 'aurinko-ranta', sceneEmoji: '☀️🏖️', label: 'Aurinko rannalla' },
    ],
  },
  {
    id: 'vene-kelluu-vedessa',
    skillGroup: 'r-compounds',
    words: ['Vene', 'kelluu', 'vedessä'],
    fullSentence: 'Vene kelluu vedessä',
    answerScene: { id: 'vene-vesi', sceneEmoji: '⛵🌊', label: 'Vene kelluu vedessä' },
    distractors: [
      { id: 'juna', sceneEmoji: '🚂💨', label: 'Juna menee' },
      { id: 'lintu', sceneEmoji: '🐦☁️', label: 'Lintu lentää' },
    ],
  },
  {
    id: 'kana-munii-munan',
    skillGroup: 'r-compounds',
    words: ['Kana', 'munii', 'munan'],
    fullSentence: 'Kana munii munan',
    answerScene: { id: 'kana-muna', sceneEmoji: '🐔🥚', label: 'Kana munii munan' },
    distractors: [
      { id: 'sika-omena', sceneEmoji: '🐷🍎', label: 'Sika syö omenan' },
      { id: 'kissa-maito', sceneEmoji: '🐱🥛', label: 'Kissa juo maitoa' },
    ],
  },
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

export const CVC_WORD_WRITE_ITEMS = [
  { targetWord: 'KALA', word: 'kala', emoji: '🐟' },
  { targetWord: 'TALO', word: 'talo', emoji: '🏠' },
  { targetWord: 'JUNA', word: 'juna', emoji: '🚂' },
  { targetWord: 'KISSA', word: 'kissa', emoji: '🐱' },
  { targetWord: 'PALLO', word: 'pallo', emoji: '⚽' },
];

export const LONG_VOWEL_WORD_WRITE_ITEMS = [
  { targetWord: 'TUULI', word: 'tuuli', emoji: '💨' },
  { targetWord: 'UUNI', word: 'uuni', emoji: '🔥' },
  { targetWord: 'SAARI', word: 'saari', emoji: '🏝️' },
  { targetWord: 'HIIRI', word: 'hiiri', emoji: '🐭' },
];

function makeWordWritingChallenge(
  skillId: string,
  spec: { targetWord: string; word: string; emoji: string }
): Challenge {
  return {
    id: uid(skillId),
    skillId,
    modality: 'write',
    kind: 'writing',
    targetGlyph: spec.targetWord[0],
    targetWord: spec.targetWord,
    caseMode: 'upper',
    contextEmoji: spec.emoji,
    contextWord: spec.word,
    speakAudio: spec.word,
    prompt: `Kirjoita sana ${spec.targetWord}`,
    spokenPrompt: `Kirjoita sana ${spec.word}!`,
    hint: `${spec.word}!`,
    explanation: `${spec.word}!`,
  };
}

function makeSentenceDecodeChallenge(
  skillId: 'r-vowel-teams' | 'r-r-controlled' | 'r-compounds'
): Challenge {
  const matching = DECODABLE_SENTENCES.filter((s) => s.skillGroup === skillId);
  const spec = pick(matching.length > 0 ? matching : DECODABLE_SENTENCES);
  const choices = shuffle([spec.answerScene, ...spec.distractors]);

  return {
    id: uid(skillId),
    skillId,
    modality: 'recognize',
    kind: 'sentence-decode',
    words: spec.words,
    fullSentence: spec.fullSentence,
    choices,
    answerId: spec.answerScene.id,
    prompt: 'Lue lause ja valitse kuva!',
    spokenPrompt: 'Lue lause ja valitse oikea kuva!',
    hint: spec.fullSentence,
    explanation: spec.fullSentence,
  };
}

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

  // Karin James fMRI-backed Freehand Letter Drawing (+ Lowercase at difficulty 3 & Missing-Letter Orthographic Writing!)
  if (preferredModality === 'write') {
    if (difficulty === 3) {
      return {
        id: uid(skillId),
        skillId,
        modality: 'write',
        kind: 'writing',
        targetGlyph: target,
        caseMode: 'lower',
        contextEmoji: info.emoji,
        contextWord: info.word,
        speakAudio: `Piirrä pieni kirjain ${upper}!`,
        prompt: `Piirrä pieni ${target}`,
        spokenPrompt: `Piirrä pieni kirjain ${upper}!`,
        hint: `Kirjain ${upper}`,
        explanation: `${info.word}!`,
      };
    }

    const missingSpec = MISSING_LETTER_WORDS[target];
    if (missingSpec && (difficulty >= 2 || Math.random() < 0.5)) {
      return {
        id: uid(skillId),
        skillId,
        modality: 'write',
        kind: 'writing',
        targetGlyph: upper,
        caseMode: 'upper',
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
      caseMode: 'upper',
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
      if (preferredModality === 'blend' || Math.random() < 0.7) {
        return makeWordSpinnerChallenge(skillId);
      }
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
      if (preferredModality === 'blend' || Math.random() < 0.5) {
        return makeWordSpinnerChallenge(skillId);
      }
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
        modality: 'manipulate',
        kind: 'syllable-drum',
        word: item.word,
        emoji: item.emoji,
        syllables: item.syllables,
        beats: item.beats,
        prompt: 'Rumpauta tavut!',
        spokenPrompt: `Rumpauta sana ${item.word}!`,
        hint: `${item.beats} ${item.beats === 1 ? 'tavu' : 'tavua'}!`,
        explanation: `${item.word}!`,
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
      if (difficulty >= 2 && Math.random() < 0.35) {
        return makeWordSpinnerChallenge(skillId);
      }
      return preferredModality === 'build'
        ? makeBuildFromPool(skillId, TWO_SYLLABLE_WORDS, ['sa', 'mi', 'ko', 'pu', 'li', 'no'])
        : makeBlendFromPool(skillId, TWO_SYLLABLE_WORDS, difficulty);

    case 'r-cvc-spell': {
      if (preferredModality === 'write') {
        if (difficulty >= 2) {
          return makeWordWritingChallenge(skillId, pick(CVC_WORD_WRITE_ITEMS));
        }
        const spec = pick(SPELL_WRITE_ITEMS);
        return {
          id: uid(skillId),
          skillId,
          modality: 'write',
          kind: 'writing',
          targetGlyph: spec.glyph,
          caseMode: 'upper',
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
      const matched = confusionContrast
        ? PHONEME_STRETCH_ITEMS.find((p) => p.targetWord === confusionContrast.expected)
        : undefined;
      const item = matched ?? pick(PHONEME_STRETCH_ITEMS);
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'phoneme-stretch',
        targetWord: item.targetWord,
        targetEmoji: item.targetEmoji,
        slots: item.slots,
        wordMeanings: item.wordMeanings,
        prompt: 'Venytä tai lyhennä!',
        spokenPrompt: `Tee sana ${item.targetWord}!`,
        hint: `${item.targetWord}!`,
        explanation: `${item.targetWord}!`,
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
      if (preferredModality === 'write' && difficulty >= 2) {
        return makeWordWritingChallenge(skillId, pick(LONG_VOWEL_WORD_WRITE_ITEMS));
      }
      return preferredModality === 'build' || difficulty === 3
        ? makeBuildFromPool(skillId, LONG_VOWEL_WORDS, ['hii', 'tuu', 'saa', 'ri', 'li', 'ni'])
        : makeBlendFromPool(skillId, LONG_VOWEL_WORDS, difficulty);

    case 'r-vowel-teams':
      if (preferredModality === 'recognize') {
        return makeSentenceDecodeChallenge('r-vowel-teams');
      }
      return preferredModality === 'build' || difficulty === 3
        ? makeBuildFromPool(skillId, THREE_SYLLABLE_WORDS, ['ko', 'na', 'la', 'si', 'pe'])
        : makeBlendFromPool(skillId, THREE_SYLLABLE_WORDS, difficulty);

    case 'r-r-controlled':
      if (preferredModality === 'recognize') {
        return makeSentenceDecodeChallenge('r-r-controlled');
      }
      return preferredModality === 'build' || difficulty === 3
        ? makeBuildFromPool(skillId, CLUSTER_WORDS, ['täh', 'lin', 'kar', 'pu', 'ti', 'vi'])
        : makeBlendFromPool(skillId, CLUSTER_WORDS, difficulty);

    case 'r-compounds': {
      if (preferredModality === 'recognize') {
        return makeSentenceDecodeChallenge('r-compounds');
      }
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
      const item = pick(SYLLABLE_SLICE_ITEMS);
      return {
        id: uid(skillId),
        skillId,
        modality: 'manipulate',
        kind: 'syllable-slice',
        word: item.word,
        emoji: item.emoji,
        syllables: item.syllables,
        prompt: 'Katkaise tavut!',
        spokenPrompt: `Katkaise sana ${item.word} tavuihin!`,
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
