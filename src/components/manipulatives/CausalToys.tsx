import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import {
  playGearTurn,
  playGentleNudge,
  playPop,
  playSparkle,
  playWheelClick,
  speakText,
} from '../../audio/soundEngine';
import type { RuleMachineChallenge, WordSpinnerChallenge } from '../../engine/types';
import type { SolveMeta } from './MathManipulatives';

interface CausalToyBaseProps {
  soundEnabled: boolean;
  voiceEnabled: boolean;
  locked: boolean;
  onSolve: (meta: SolveMeta) => void;
}

// =========================================================================
// 1. WORD SPINNER (Montessori Combinatorial Onset-Rime Wheel!)
// =========================================================================
export const WordSpinnerView: React.FC<
  CausalToyBaseProps & { challenge: WordSpinnerChallenge }
> = ({ challenge, soundEnabled, voiceEnabled, locked, onSolve }) => {
  const safeInitial =
    challenge.onsets.length > 0
      ? ((challenge.initialIndex % challenge.onsets.length) + challenge.onsets.length) %
        challenge.onsets.length
      : 0;

  const [currentIdx, setCurrentIdx] = useState<number>(safeInitial);
  const [spinning, setSpinning] = useState(false);
  const [solved, setSolved] = useState(false);
  const [spinCount, setSpinCount] = useState(0);

  const solvedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    solvedRef.current = false;
    setCurrentIdx(safeInitial);
    setSpinning(false);
    setSolved(false);
    setSpinCount(0);
    return clearTimers;
  }, [challenge.id, safeInitial]);

  const len = Math.max(1, challenge.onsets.length);
  const currentOnset = challenge.onsets[currentIdx] ?? '';
  const prevOnset = challenge.onsets[(currentIdx - 1 + len) % len] ?? '';
  const nextOnset = challenge.onsets[(currentIdx + 1) % len] ?? '';
  const currentWord = `${currentOnset}${challenge.rime}`;
  const currentEmoji = challenge.wordMeanings[currentWord] ?? '✨';

  const selectOnsetIndex = (nextIdx: number) => {
    if (locked || solvedRef.current || challenge.onsets.length === 0) return;
    const wrappedIdx = ((nextIdx % len) + len) % len;
    if (wrappedIdx === currentIdx) {
      speakText(currentWord, voiceEnabled, 0.9);
      return;
    }

    const nextCount = spinCount + 1;
    setSpinCount(nextCount);
    setCurrentIdx(wrappedIdx);
    setSpinning(true);
    playWheelClick(soundEnabled, wrappedIdx);

    const spinReset = window.setTimeout(() => setSpinning(false), 260);
    timersRef.current.push(spinReset);

    const nextWord = `${challenge.onsets[wrappedIdx]}${challenge.rime}`;
    const isMatch = nextWord === challenge.targetWord;

    if (isMatch) {
      solvedRef.current = true;
      setSolved(true);
      playSparkle(soundEnabled);

      // Exploratory spinning through 1 full wheel cycle is clean discovery (0 mistakes)
      const mistakes = Math.max(0, nextCount - len);
      let settled = false;
      let spoken = !voiceEnabled;
      let finished = false;

      const tryComplete = () => {
        if (finished || !settled || !spoken) return;
        finished = true;
        clearTimers();
        onSolve({ mistakes });
      };

      const settleTimer = window.setTimeout(() => {
        settled = true;
        tryComplete();
      }, 600);
      timersRef.current.push(settleTimer);

      const fallbackTimer = window.setTimeout(() => {
        settled = true;
        spoken = true;
        tryComplete();
      }, 1500);
      timersRef.current.push(fallbackTimer);

      if (voiceEnabled) {
        speakText(nextWord, true, 0.9, () => {
          spoken = true;
          tryComplete();
        });
      }
    } else {
      speakText(nextWord, voiceEnabled, 0.9);
    }
  };

  return (
    <div className={`manipulative-stack word-spinner-stage ${solved ? 'is-solved' : ''}`}>
      {/* Target Picture + Speaker Orb */}
      <button
        type="button"
        className="picture-speaker-card word-spinner-target"
        onClick={() => speakText(challenge.targetWord, voiceEnabled, 0.88)}
        aria-label={`Kuuntele kohdesana ${challenge.targetWord}`}
      >
        <span className="huge-emoji">{challenge.targetEmoji}</span>
        <Volume2 size={20} className="cyan-text" />
      </button>

      {/* Tactile Word Transformer Machine */}
      <div className={`word-spinner-machine ${solved ? 'is-solved' : ''}`}>
        <button
          type="button"
          disabled={locked || solved}
          className={`spinner-wheel-btn ${spinning ? 'is-spinning' : ''} ${
            solved ? 'is-match' : ''
          }`}
          onClick={() => selectOnsetIndex(currentIdx + 1)}
          aria-label={`Pyöritä kirjainkiekkoa, nyt ${currentOnset}`}
        >
          <span className="spinner-wheel-arrow is-up" aria-hidden="true">
            ▲
          </span>
          <span className="spinner-wheel-peek is-prev" aria-hidden="true">
            {prevOnset}
          </span>
          <span className="spinner-wheel-current">{currentOnset}</span>
          <span className="spinner-wheel-peek is-next" aria-hidden="true">
            {nextOnset}
          </span>
          <span className="spinner-wheel-arrow is-down" aria-hidden="true">
            ▼
          </span>
        </button>

        <div className={`spinner-rime-tile ${solved ? 'is-match' : ''}`}>
          {challenge.rime}
        </div>
      </div>

      {/* Live Meaning Stage */}
      <button
        type="button"
        className={`spinner-meaning-stage ${spinning ? 'is-morphing' : ''} ${
          solved ? 'is-match' : ''
        }`}
        onClick={() => speakText(currentWord, voiceEnabled, 0.9)}
        aria-live="polite"
      >
        <span className="spinner-meaning-emoji" aria-hidden="true">
          {currentEmoji}
        </span>
        <span className="spinner-meaning-word">{currentWord}</span>
        <Volume2 size={16} className="cyan-text" />
      </button>

      {/* Compact Quick-Wheel Letter Row */}
      <div className="word-spinner-chips" role="group" aria-label="Alkukirjaimet">
        {challenge.onsets.map((letter, idx) => {
          const isActive = idx === currentIdx;
          return (
            <button
              key={`${letter}-${idx}`}
              type="button"
              disabled={locked || solved}
              className={`word-spinner-chip ${isActive ? 'is-active' : ''} ${
                solved && isActive ? 'is-match' : ''
              }`}
              onClick={() => selectOnsetIndex(idx)}
              aria-label={`Valitse kirjain ${letter}`}
            >
              {letter}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// =========================================================================
// 2. RULE MACHINE (Feynman / Papert Interactive Input -> Output Machine!)
// =========================================================================
export const RuleMachineView: React.FC<
  CausalToyBaseProps & { challenge: RuleMachineChallenge }
> = ({ challenge, soundEnabled, locked, onSolve }) => {
  const [revealedIndices, setRevealedIndices] = useState<number[]>(() =>
    challenge.examples.length > 0 ? [0] : []
  );
  const [churning, setChurning] = useState(false);
  const [activePipe, setActivePipe] = useState<{
    input: number;
    output: number | '?';
  } | null>(() =>
    challenge.examples[0]
      ? { input: challenge.examples[0].input, output: challenge.examples[0].output }
      : null
  );
  const [latestLogIdx, setLatestLogIdx] = useState<number | null>(
    challenge.examples.length > 0 ? 0 : null
  );
  const [wrongChoices, setWrongChoices] = useState<Set<number>>(() => new Set());
  const [solved, setSolved] = useState(false);

  const solvedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    solvedRef.current = false;
    setRevealedIndices(challenge.examples.length > 0 ? [0] : []);
    setChurning(false);
    setActivePipe(
      challenge.examples[0]
        ? { input: challenge.examples[0].input, output: challenge.examples[0].output }
        : null
    );
    setLatestLogIdx(challenge.examples.length > 0 ? 0 : null);
    setWrongChoices(new Set());
    setSolved(false);
    return clearTimers;
  }, [challenge.id]);

  const handleFeedExample = (idx: number) => {
    if (locked || solvedRef.current || churning) return;
    const ex = challenge.examples[idx];
    if (!ex) return;

    playGearTurn(soundEnabled);
    setChurning(true);
    setActivePipe({ input: ex.input, output: '?' });

    const t = window.setTimeout(() => {
      setChurning(false);
      setActivePipe({ input: ex.input, output: ex.output });
      setRevealedIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
      setLatestLogIdx(idx);
      playPop(soundEnabled, idx + 2);
    }, 420);
    timersRef.current.push(t);
  };

  const handleChoiceTap = (val: number) => {
    if (locked || solvedRef.current || wrongChoices.has(val)) return;

    if (val === challenge.answer) {
      solvedRef.current = true;
      setSolved(true);
      setChurning(true);
      setActivePipe({ input: challenge.testInput, output: '?' });
      playGearTurn(soundEnabled);

      const mistakes = wrongChoices.size;
      const revealTimer = window.setTimeout(() => {
        setChurning(false);
        setActivePipe({ input: challenge.testInput, output: challenge.answer });
        playSparkle(soundEnabled);

        const doneTimer = window.setTimeout(() => {
          onSolve({ mistakes });
        }, 380);
        timersRef.current.push(doneTimer);
      }, 420);
      timersRef.current.push(revealTimer);
    } else {
      playGentleNudge(soundEnabled);
      setWrongChoices((prev) => new Set(prev).add(val));
    }
  };

  return (
    <div className={`manipulative-stack rule-machine-stage ${solved ? 'is-solved' : ''}`}>
      {/* Interactive Test Marble Inputs */}
      <div className="rule-machine-inputs" role="group" aria-label="Testikuulat">
        {challenge.examples.map((ex, idx) => {
          const isTested = revealedIndices.includes(idx);
          const isActive = activePipe?.input === ex.input;
          return (
            <button
              key={`${ex.input}-${idx}`}
              type="button"
              disabled={locked || solved || churning}
              className={`rule-marble-btn ${isTested ? 'is-tested' : ''} ${
                isActive ? 'is-active' : ''
              }`}
              onClick={() => handleFeedExample(idx)}
              aria-label={`Pudota luku ${ex.input} koneeseen`}
            >
              <span className="rule-marble-num">{ex.input}</span>
            </button>
          );
        })}
      </div>

      {/* Cosmic Rule Machine Chassis */}
      <div
        className={`rule-machine-chassis ${churning ? 'is-churning' : ''} ${
          solved ? 'is-solved' : ''
        }`}
      >
        <div className="rule-machine-funnel" aria-label="Sisäänmeno">
          <span className="rule-marble-token is-in">
            {activePipe ? activePipe.input : '?'}
          </span>
        </div>

        <div className="rule-machine-core">
          <span
            className={`rule-gear is-primary ${churning ? 'is-churning' : ''}`}
            aria-hidden="true"
          >
            ⚙
          </span>
          <span
            className={`rule-gear is-secondary ${churning ? 'is-churning' : ''}`}
            aria-hidden="true"
          >
            ⚙
          </span>
          {solved ? (
            <span className="rule-badge-reveal">{challenge.ruleBadge}</span>
          ) : (
            <span className="rule-core-mystery" aria-hidden="true">
              ?
            </span>
          )}
        </div>

        <div className="rule-machine-chute" aria-label="Ulostulo">
          <span
            className={`rule-marble-token is-out ${churning ? 'is-pending' : ''} ${
              solved ? 'is-win' : ''
            }`}
          >
            {activePipe ? activePipe.output : '?'}
          </span>
        </div>
      </div>

      {/* Live Discovery Log Tray */}
      <div className="rule-log-row" aria-live="polite">
        {revealedIndices.map((idx) => {
          const ex = challenge.examples[idx];
          if (!ex) return null;
          return (
            <span
              key={`${ex.input}-${ex.output}-${idx}`}
              className={`rule-log-chip ${latestLogIdx === idx ? 'is-latest' : ''}`}
            >
              <span className="cyan-text">{ex.input}</span>
              <span className="rule-log-arrow">→</span>
              <span className="gold-text">{ex.output}</span>
            </span>
          );
        })}
      </div>

      {/* Mystery Input Target Pill */}
      <div className={`equation-pill rule-mystery-pill ${solved ? 'is-win-pop' : ''}`}>
        <span className="cyan-text">{challenge.testInput}</span>
        <span> → </span>
        <span className="gold-text">{solved ? challenge.answer : '?'}</span>
      </div>

      {/* 4 Tactile Choice Marbles */}
      <div className="choice-grid cols-4 rule-choices">
        {challenge.choices.map((num) => {
          const isWrong = wrongChoices.has(num);
          const isWin = solved && num === challenge.answer;
          return (
            <button
              key={num}
              type="button"
              disabled={locked || solved || isWrong}
              className={`choice-tile big-number rule-choice-marble ${
                isWrong ? 'is-wrong-dim' : ''
              } ${isWin ? 'is-win-pop' : ''}`}
              onClick={() => handleChoiceTap(num)}
            >
              {num}
            </button>
          );
        })}
      </div>
    </div>
  );
};
