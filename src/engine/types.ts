export type Domain = 'math' | 'reading';

export type SkillStatus = 'locked' | 'frontier' | 'learning' | 'mastered' | 'due';

export interface PrereqEdge {
  /** Prerequisite skill ID */
  id: string;
  /**
   * FIRe weight (0..1): how strongly practicing the parent skill
   * implicitly exercises this prerequisite.
   */
  weight: number;
}

export interface SkillNode {
  id: string;
  domain: Domain;
  title: string;
  shortTitle: string;
  tier: number; // 1..6 (bottom to top progression)
  col: number; // Horizontal coordinate on constellation grid (0..4)
  icon: string;
  tagline: string;
  scienceNote: string;
  prerequisites: PrereqEdge[];
  /** Number of independent solves typically needed to reach mastery */
  masteryTarget: number;
}

export interface SkillProgress {
  skillId: string;
  /** Mastery score in [0, 1]. >= 0.85 counts as mastered */
  mastery: number;
  /** Memory stability half-life in days (FSRS-inspired) */
  stabilityDays: number;
  /** Timestamp (ms) of last explicit or strong implicit review */
  lastReviewedAt: number;
  /** Total explicit attempts */
  attempts: number;
  /** Total explicit correct answers */
  corrects: number;
  /** Current consecutive correct streak */
  streak: number;
  /** Cumulative implicit FIRe credit earned from higher-tier skills */
  implicitCredit: number;
  /** Rolling average response time in ms */
  avgResponseMs: number;
  /** Whether initial placement came from adaptive diagnostic */
  inferredFromDiagnostic?: boolean;
}

export interface FireCreditEvent {
  timestamp: number;
  sourceSkillId: string;
  targetSkillId: string;
  credit: number;
  preventedExplicitReview: boolean;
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
  /** Simulated time offset in days for testing spaced repetition & FIRe */
  simulatedDaysOffset: number;
  skills: Record<string, SkillProgress>;
  fireLog: FireCreditEvent[];
  recentSessions: SessionSummary[];
  totalStars: number;
  soundEnabled: boolean;
  voiceEnabled: boolean;
}

export type ScaffoldLevel = 0 | 1 | 2;
// 2 = Worked visual guide / active scaffold
// 1 = Light hint available on tap
// 0 = Independent recall (faded scaffold)

export interface QuestItem {
  id: string;
  skillId: string;
  role: 'target' | 'review' | 'interleave' | 'remediation';
  scaffoldLevel: ScaffoldLevel;
  difficulty: 1 | 2 | 3;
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
  | MorphemeSnapChallenge;

export interface BaseChallenge {
  id: string;
  skillId: string;
  prompt: string;
  spokenPrompt?: string;
  workedExample?: string;
  hint: string;
  explanation: string;
}

export interface TenFrameChallenge extends BaseChallenge {
  kind: 'ten-frame';
  frameSize: 5 | 10 | 20;
  /** Pre-filled glowing stars (locked) */
  initialCount: number;
  /** Target total stars the learner must tap/build */
  targetTotal: number;
  /** Visual accent color for added counters */
  mode: 'build-total' | 'make-target' | 'add-bridge';
  equationHint?: string;
}

export interface DotSubitizeChallenge extends BaseChallenge {
  kind: 'dot-subitize';
  dots: Array<{ x: number; y: number; color?: string }>;
  /** Flash briefly on harder levels to train true subitizing (ms, 0 = always visible) */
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
  jump: number; // positive or negative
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
  /** Equation: coef * x + leftConst = rightConst */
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
  /** Individual grapheme/phoneme tiles the child taps to hear & blend */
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
  /** Ordered correct tile graphemes */
  solutionTiles: string[];
  /** Bank of available tiles (includes distractors) */
  bankTiles: Array<{ id: string; grapheme: string; phonemeSpeak: string }>;
}

export interface MorphemeSnapChallenge extends BaseChallenge {
  kind: 'morpheme-snap';
  clue: string;
  slots: Array<'prefix' | 'root' | 'suffix' | 'part1' | 'part2'>;
  solution: string[];
  optionsPerSlot: string[][];
  resultingWord: string;
}
