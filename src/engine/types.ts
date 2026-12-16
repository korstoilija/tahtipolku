export type Domain = 'math' | 'reading';
export type DomainFilter = Domain | 'all';

export type SkillStatus = 'locked' | 'frontier' | 'learning' | 'mastered' | 'due';

export type Modality = 'recognize' | 'write' | 'blend' | 'build' | 'manipulate';

export interface PrereqEdge {
  /** Prerequisite skill ID */
  id: string;
  /** FIRe weight (0..1) */
  weight: number;
}

export interface SkillNode {
  id: string;
  domain: Domain;
  title: string;
  shortTitle: string;
  tier: number; // 1..6
  col: number; // 0..4
  icon: string;
  tagline: string;
  scienceNote: string;
  prerequisites: PrereqEdge[];
  masteryTarget: number;
}

export interface SkillProgress {
  skillId: string;
  /** Mastery score in [0, 1]. >= 0.85 counts as mastered */
  mastery: number;
  /** Memory stability half-life in days */
  stabilityDays: number;
  /** Timestamp (ms) of last explicit or strong implicit review */
  lastReviewedAt: number;
  attempts: number;
  corrects: number;
  streak: number;
  /** Consecutive fast, first-try, no-hint solves (drives Fast-Track Validation!) */
  fluentStreak: number;
  /** Consecutive effortless first-try solves (mistakes === 0 && responseMs <= 6500) */
  effortlessStreak?: number;
  /** Modalities demonstrated cleanly on this skill */
  demonstratedModalities?: Modality[];
  implicitCredit: number;
  avgResponseMs: number;
  inferredFromDiagnostic?: boolean;
  /** Validated via fast-track fluent performance */
  fastTracked?: boolean;
  /** Timestamp (ms) when skill transitioned from unmastered to mastered */
  masteredAt?: number;
}

export interface FireCreditEvent {
  timestamp: number;
  sourceSkillId: string;
  targetSkillId: string;
  credit: number;
  preventedExplicitReview: boolean;
}

export interface ConfusionRecord {
  expected: string;
  chosen: string;
  skillId: string;
  count: number;
  lastSeenAt: number;
}

export interface SessionSummary {
  id: string;
  timestamp: number;
  domain: Domain | 'mixed';
  primarySkillId: string;
  correctCount: number;
  totalCount: number;
  fireCreditsAwarded: number;
  masteredSkills: string[];
}

export interface LearnerProfile {
  id: string;
  name: string;
  avatar: string;
  createdAt: number;
  simulatedDaysOffset: number;
  skills: Record<string, SkillProgress>;
  fireLog: FireCreditEvent[];
  confusions?: ConfusionRecord[];
  recentSessions: SessionSummary[];
  totalStars: number;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  pinnedNextSkillId?: string | null;
  parentGateMathLock?: boolean;
  recentlyMasteredIds?: string[];
  /** Live challenge difficulty bias: -1 = Easier (🌱), 0 = Adaptive (⭐), 1 = Harder (🔥) */
  challengeBias?: -1 | 0 | 1;
}

export type ScaffoldLevel = 0 | 1 | 2;
// 2 = Worked guide / strong scaffold (2 choices, animated writing stroke)
// 1 = Light scaffold (3 choices, faint ghost guide)
// 0 = Independent mastery (4 choices, blank freehand slate — Karin James fMRI!)

export interface QuestItem {
  id: string;
  skillId: string;
  role: 'target' | 'review' | 'interleave' | 'remediation' | 'stretch';
  scaffoldLevel: ScaffoldLevel;
  difficulty: 1 | 2 | 3;
  preferredModality?: Modality;
  confusionContrast?: { expected: string; distractor: string };
  /** True when scheduled as an edge-of-chaos Surprise Wonder Twist or stretch jump */
  isSurprise?: boolean;
}

export interface QuestSession {
  id: string;
  primarySkillId: string;
  domain: Domain;
  title: string;
  items: QuestItem[];
  remediationTriggeredFor?: string;
}

export interface DiagnosticState {
  domain: Domain;
  testedIds: string[];
  confirmedMastered: string[];
  confirmedNotMastered: string[];
  currentSkillId: string | null;
  history: Array<{ skillId: string; correct: boolean }>;
  done: boolean;
}

// ---------- Interactive Manipulative Challenges ----------

export type Challenge =
  | TenFrameChallenge
  | CuisenaireChallenge
  | DotSubitizeChallenge
  | CompareQuantityChallenge
  | NumberLineChallenge
  | PlaceValueChallenge
  | ArrayBuilderChallenge
  | FractionBarChallenge
  | BalanceScaleChallenge
  | ChoiceChallenge
  | PhonicsBlendChallenge
  | PhonicsBuildChallenge
  | WritingChallenge
  | MorphemeSnapChallenge
  | PhonemeStretchChallenge
  | SyllableDrumChallenge
  | SyllableSliceChallenge
  | SentenceDecodeChallenge
  | DivisionDealerChallenge
  | SkipJumpChallenge
  | WordSpinnerChallenge
  | RuleMachineChallenge;

export interface BaseChallenge {
  id: string;
  skillId: string;
  modality?: Modality;
  prompt: string;
  spokenPrompt?: string;
  workedExample?: string;
  hint: string;
  explanation: string;
}

export interface TenFrameChallenge extends BaseChallenge {
  kind: 'ten-frame';
  frameSize: 5 | 10 | 20;
  initialCount: number;
  targetTotal: number;
  mode: 'build-total' | 'make-target' | 'add-bridge';
  equationHint?: string;
}

/**
 * Proportional Cuisenaire length bars:
 * Visually snap colored proportional rods to match target bar length —
 * impossible to reward-hack, zero Check button needed!
 */
export interface CuisenaireChallenge extends BaseChallenge {
  kind: 'cuisenaire';
  /** Target total length (e.g. 5, 10, 12, 15) */
  targetLength: number;
  /** Pre-placed starting rod length (e.g. 3 in "3 + ? = 10") or 0 */
  givenLength: number;
  /** Available rod lengths in the tray to snap in */
  trayRods: number[];
  /** Optional equation display (e.g. "3 + ? = 10" or "3 × 4") */
  equationLabel?: string;
  /** If > 1, child snaps `repeatCount` equal rods (multiplication!) */
  repeatEqualRod?: { rodLength: number; count: number };
}

export interface DotSubitizeChallenge extends BaseChallenge {
  kind: 'dot-subitize';
  dots: Array<{ x: number; y: number; color?: string }>;
  flashMs: number;
  answer: number;
  choices: number[];
}

export interface CompareQuantityChallenge extends BaseChallenge {
  kind: 'compare';
  leftCount: number;
  rightCount: number;
  leftVisual: 'dots' | 'number' | 'fraction';
  rightVisual: 'dots' | 'number' | 'fraction';
  leftLabel?: string;
  rightLabel?: string;
  answer: '<' | '=' | '>';
}

export interface NumberLineChallenge extends BaseChallenge {
  kind: 'number-line';
  min: number;
  max: number;
  start: number;
  jump: number;
  answer: number;
}

export interface PlaceValueChallenge extends BaseChallenge {
  kind: 'place-value';
  targetNumber: number;
  mode: 'build-number' | 'add-two-digit';
  initialTens?: number;
  initialOnes?: number;
  addend?: number;
}

export interface ArrayBuilderChallenge extends BaseChallenge {
  kind: 'array-builder';
  rows: number;
  cols: number;
  mode: 'build-array' | 'count-array';
  answer?: number;
  choices?: number[];
}

export interface FractionBarChallenge extends BaseChallenge {
  kind: 'fraction-bar';
  denominator: number;
  targetNumerator: number;
  referenceBar?: { numerator: number; denominator: number };
}

export interface BalanceScaleChallenge extends BaseChallenge {
  kind: 'balance-scale';
  coef: number;
  leftConst: number;
  rightConst: number;
  answer: number;
  choices: number[];
}

export interface ChoiceChallenge extends BaseChallenge {
  kind: 'choice';
  visualBadge?: string;
  visualSubtext?: string;
  audioWord?: string;
  /** Optional interactive multiplication/division star array (shown on scaffold or error!) */
  visualArray?: { rows: number; cols: number; mode: 'multiply' | 'divide' };
  choices: Array<{
    id: string;
    label: string;
    sublabel?: string;
    emoji?: string;
    speakText?: string;
  }>;
  answerId: string;
}

export interface PhonicsBlendChallenge extends BaseChallenge {
  kind: 'phonics-blend';
  tiles: Array<{ grapheme: string; phonemeSpeak: string }>;
  targetWord: string;
  choices: Array<{ id: string; word: string; emoji: string }>;
  answerId: string;
}

export interface PhonicsBuildChallenge extends BaseChallenge {
  kind: 'phonics-build';
  targetWord: string;
  emoji: string;
  speakWord: string;
  solutionTiles: string[];
  bankTiles: Array<{ id: string; grapheme: string; phonemeSpeak: string }>;
}

/**
 * Karin James fMRI-backed Freehand Writing Canvas:
 * Stage 2 = animated guide + soft rail; Stage 1 = faint ghost; Stage 0 = blank slate + corner model!
 */
export interface WritingChallenge extends BaseChallenge {
  kind: 'writing';
  /** Single character to draw ('A'..'Ö', '0'..'9') */
  targetGlyph: string;
  /** Optional multi-box word or syllable to write */
  targetWord?: string;
  /** Optional letter case mode ('upper' | 'lower') */
  caseMode?: 'upper' | 'lower';
  /** Optional context emoji + word (e.g. ☀️ + "aurinko") */
  contextEmoji?: string;
  contextWord?: string;
  /** Optional missing-letter orthographic mapping display, e.g. "_ISSA" for K -> KISSA */
  wordMask?: string;
  speakAudio?: string;
}

export interface MorphemeSnapChallenge extends BaseChallenge {
  kind: 'morpheme-snap';
  clue: string;
  slots: Array<'prefix' | 'root' | 'suffix' | 'part1' | 'part2'>;
  solution: string[];
  optionsPerSlot: string[][];
  resultingWord: string;
}

export interface PhonemeStretchChallenge extends BaseChallenge {
  kind: 'phoneme-stretch';
  targetWord: string;
  targetEmoji: string;
  /** Base slots the child can tap/stretch: e.g. [{ base: 't', stretched: 't', canStretch: false }, { base: 'u', stretched: 'uu', canStretch: true }, { base: 'l', stretched: 'll', canStretch: true }, { base: 'i', stretched: 'ii', canStretch: false }] */
  slots: Array<{ base: string; stretched: string; canStretch: boolean; targetStretched: boolean }>;
  /** Lookup map of resulting real Finnish words -> emoji for playful live preview (e.g. { tuli: '🔥', tuuli: '💨', tulli: '🏛️' }) */
  wordMeanings: Record<string, string>;
}

export interface SyllableDrumChallenge extends BaseChallenge {
  kind: 'syllable-drum';
  word: string;
  emoji: string;
  syllables: string[]; // e.g. ['au', 'rin', 'ko']
  beats: number;
}

export interface SyllableSliceChallenge extends BaseChallenge {
  kind: 'syllable-slice';
  word: string;
  emoji: string;
  syllables: string[]; // e.g. ['kis', 'sa'] -> cut after index 2 ('kis' | 'sa')
}

export interface SentenceDecodeChallenge extends BaseChallenge {
  kind: 'sentence-decode';
  words: string[]; // e.g. ['Kissa', 'syö', 'kalaa'] — each word tap-to-hear!
  fullSentence: string;
  choices: Array<{ id: string; sceneEmoji: string; label: string }>;
  answerId: string;
}

export interface DivisionDealerChallenge extends BaseChallenge {
  kind: 'division-dealer';
  dividend: number; // total stars (e.g. 12)
  divisor: number; // number of rocket baskets (e.g. 3)
  quotient: number; // stars per basket (e.g. 4)
  basketEmoji: string; // e.g. '🚀' or '🧺'
}

export interface SkipJumpChallenge extends BaseChallenge {
  kind: 'skip-jump';
  step: number; // e.g. 2, 3, 4, 5, 10
  sequence: number[]; // length 5, e.g. [4, 8, 12, 16, 20]
  missingIndex: number; // e.g. 2 (12 is missing)
  answer: number;
  choices: number[];
}

export interface WordSpinnerChallenge extends BaseChallenge {
  kind: 'word-spinner';
  /** Fixed rime / ending, e.g. 'alo' or 'ala' or 'ukka' */
  rime: string;
  /** Spin options for the onset letter, e.g. ['t', 'v', 'p', 'k'] */
  onsets: string[];
  /** Starting onset index (guaranteed !== target index) */
  initialIndex: number;
  /** Map of resulting full word -> emoji (e.g. { talo: '🏠', valo: '💡', palo: '🔥' }) */
  wordMeanings: Record<string, string>;
  targetWord: string;
  targetEmoji: string;
}

export interface RuleMachineChallenge extends BaseChallenge {
  kind: 'rule-machine';
  /** Interactive example inputs the child can drop into the funnel to discover the rule */
  examples: Array<{ input: number; output: number }>;
  /** Mystery input to predict */
  testInput: number;
  answer: number;
  choices: number[];
  /** Human-readable Finnish rule reveal after solve, e.g. '+ 3' or '× 2' */
  ruleBadge: string;
}
