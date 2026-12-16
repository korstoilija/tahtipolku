import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Scissors, Volume2 } from 'lucide-react';
import {
  playDrum,
  playGentleNudge,
  playGlideNote,
  playSlice,
  playSparkle,
  playWoodTap,
  speakText,
} from '../../audio/soundEngine';
import type {
  PhonemeStretchChallenge,
  SentenceDecodeChallenge,
  SyllableDrumChallenge,
  SyllableSliceChallenge,
} from '../../engine/types';
import type { SolveMeta } from './MathManipulatives';
import { illustrationForWordOrEmoji } from '../animals/AnimalCast';

interface LiteracyToyBaseProps {
  soundEnabled: boolean;
  voiceEnabled: boolean;
  locked: boolean;
  onSolve: (meta: SolveMeta) => void;
}

function getInitialStretchState(challenge: PhonemeStretchChallenge): boolean[] {
  const hasAnyTargetStretch = challenge.slots.some((s) => s.targetStretched);
  if (hasAnyTargetStretch) {
    return challenge.slots.map(() => false);
  }
  // Target word uses all short sounds (e.g. "tuli"): start with one stretchable slot
  // stretched to a real Finnish word so the child actively shrinks it to match!
  const stretchableIndices = challenge.slots
    .map((s, idx) => (s.canStretch ? idx : -1))
    .filter((idx) => idx >= 0);

  for (const idx of stretchableIndices) {
    const candidate = challenge.slots.map((_, i) => i === idx);
    const word = challenge.slots
      .map((s, i) => (candidate[i] ? s.stretched : s.base))
      .join('');
    if (challenge.wordMeanings[word]) {
      return candidate;
    }
  }
  const fallbackIdx = stretchableIndices[0] ?? -1;
  return challenge.slots.map((_, i) => i === fallbackIdx);
}

// =========================================================================
// 1. ÄÄNNEVENYTIN (Finnish Phonemic Quantity Toy: tuli <-> tuuli <-> tulli)
// =========================================================================
export const PhonemeStretchView: React.FC<
  LiteracyToyBaseProps & { challenge: PhonemeStretchChallenge }
> = ({ challenge, soundEnabled, voiceEnabled, locked, onSolve }) => {
  const [stretched, setStretched] = useState<boolean[]>(() =>
    getInitialStretchState(challenge)
  );
  const [mistakes, setMistakes] = useState(0);
  const [solved, setSolved] = useState(false);
  const [poppedIdx, setPoppedIdx] = useState<number | null>(null);
  const solvedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    solvedRef.current = false;
    setStretched(getInitialStretchState(challenge));
    setMistakes(0);
    setSolved(false);
    setPoppedIdx(null);
    return clearTimers;
  }, [challenge.id]);

  const liveWord = useMemo(
    () =>
      challenge.slots
        .map((slot, idx) => (stretched[idx] ? slot.stretched : slot.base))
        .join(''),
    [challenge.slots, stretched]
  );

  const liveEmoji = challenge.wordMeanings[liveWord];

  const handleToggleSlot = (idx: number) => {
    if (locked || solvedRef.current) return;
    const slot = challenge.slots[idx];
    if (!slot || !slot.canStretch) return;

    const nextStretched = stretched.map((val, i) => (i === idx ? !val : val));
    const isNowStretched = nextStretched[idx];
    const nextWord = challenge.slots
      .map((s, i) => (nextStretched[i] ? s.stretched : s.base))
      .join('');

    setStretched(nextStretched);
    setPoppedIdx(idx);
    const popTimer = window.setTimeout(() => setPoppedIdx(null), 280);
    timersRef.current.push(popTimer);

    if (isNowStretched) {
      playGlideNote(soundEnabled, idx + 2);
    } else {
      playWoodTap(soundEnabled, idx + 1);
    }

    const isExactMatch = challenge.slots.every(
      (s, i) => nextStretched[i] === s.targetStretched
    );

    if (isExactMatch) {
      solvedRef.current = true;
      setSolved(true);
      playSparkle(soundEnabled);
      const mistakesCount = mistakes;
      const settleTimer = window.setTimeout(() => {
        let finished = false;
        const finishSolve = () => {
          if (finished) return;
          finished = true;
          clearTimers();
          onSolve({ mistakes: mistakesCount });
        };
        const fallback = window.setTimeout(finishSolve, 1200);
        timersRef.current.push(fallback);
        speakText(challenge.targetWord, voiceEnabled, 0.86, finishSolve);
      }, 550);
      timersRef.current.push(settleTimer);
      return;
    }

    const nextMeaning = challenge.wordMeanings[nextWord];
    if (nextMeaning) {
      speakText(nextWord, voiceEnabled, 0.88);
    }
    if (isNowStretched !== slot.targetStretched) {
      setMistakes((m) => m + 1);
    }
  };

  return (
    <div className={`manipulative-stack stretch-stage ${solved ? 'is-solved' : ''}`}>
      {/* Target Emoji + Replay Audio */}
      <button
        type="button"
        className="picture-speaker-card stretch-target-card"
        onClick={() => speakText(challenge.targetWord, voiceEnabled, 0.86)}
        aria-label={`Kuuntele kohdesana ${challenge.targetWord}`}
      >
        {(() => {
          const illus = illustrationForWordOrEmoji(
            challenge.targetWord,
            challenge.targetEmoji
          );
          return illus ? (
            <img
              src={illus.src}
              alt={illus.alt}
              className="choice-illus-img is-large"
              draggable={false}
            />
          ) : (
            <span className="huge-emoji">{challenge.targetEmoji}</span>
          );
        })()}
        <Volume2 size={20} className="cyan-text" />
      </button>

      {/* Elastic Letter Tiles */}
      <div className="stretch-tiles-row">
        {challenge.slots.map((slot, idx) => {
          const isStretched = stretched[idx];
          const text = isStretched ? slot.stretched : slot.base;
          return (
            <button
              key={`${slot.base}-${idx}`}
              type="button"
              disabled={locked || solved || !slot.canStretch}
              className={`stretch-tile ${slot.canStretch ? 'can-stretch' : 'is-fixed'} ${
                isStretched ? 'is-stretched' : ''
              } ${poppedIdx === idx ? 'is-popping' : ''}`}
              onClick={() => handleToggleSlot(idx)}
              aria-label={
                slot.canStretch
                  ? `Venytä tai lyhennä äänne ${text}`
                  : `Kirjain ${text}`
              }
            >
              <span className="stretch-tile-glyph">{text}</span>
              {slot.canStretch && (
                <span className="stretch-cue" aria-hidden="true">
                  {isStretched ? '↔' : '···'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Live Assembled Word + Meaning Preview */}
      <button
        type="button"
        className={`stretch-live-preview ${liveEmoji ? 'is-known-word' : ''} ${
          solved ? 'is-match' : ''
        }`}
        onClick={() => {
          if (liveEmoji) {
            speakText(liveWord, voiceEnabled, 0.88);
          }
        }}
      >
        <span className="stretch-live-emoji" aria-hidden="true">
          {liveEmoji ?? '🫧'}
        </span>
        <span className="stretch-live-word">{liveWord}</span>
        {liveEmoji && <Volume2 size={16} className="cyan-text" />}
      </button>
    </div>
  );
};

// =========================================================================
// 2. RYTMIRUMPU (Tactile Syllable Rhythm Drum for Finnish Syllables)
// =========================================================================
export const SyllableDrumView: React.FC<
  LiteracyToyBaseProps & { challenge: SyllableDrumChallenge }
> = ({ challenge, soundEnabled, voiceEnabled, locked, onSolve }) => {
  const [taps, setTaps] = useState(0);
  const [beating, setBeating] = useState(false);
  const [nudging, setNudging] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [solved, setSolved] = useState(false);

  const solvedRef = useRef(false);
  const settleTimerRef = useRef<number | null>(null);
  const beatTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const mistakesRef = useRef(0);

  const clearAllTimers = () => {
    if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
    if (beatTimerRef.current) window.clearTimeout(beatTimerRef.current);
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
    settleTimerRef.current = null;
    beatTimerRef.current = null;
    resetTimerRef.current = null;
    fallbackTimerRef.current = null;
  };

  useEffect(() => {
    clearAllTimers();
    solvedRef.current = false;
    mistakesRef.current = 0;
    setTaps(0);
    setBeating(false);
    setNudging(false);
    setMistakes(0);
    setSolved(false);
    return clearAllTimers;
  }, [challenge.id]);

  const handleDrumTap = () => {
    if (locked || solvedRef.current || nudging) return;

    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }

    const nextTaps = taps + 1;

    if (nextTaps > challenge.beats) {
      // Child over-tapped: warm nudge & reset beat count cleanly
      playGentleNudge(soundEnabled);
      setNudging(true);
      setTaps(nextTaps);
      mistakesRef.current += 1;
      setMistakes(mistakesRef.current);
      resetTimerRef.current = window.setTimeout(() => {
        setNudging(false);
        setTaps(0);
      }, 520);
      return;
    }

    setTaps(nextTaps);
    playDrum(soundEnabled, nextTaps - 1);
    setBeating(true);
    if (beatTimerRef.current) window.clearTimeout(beatTimerRef.current);
    beatTimerRef.current = window.setTimeout(() => setBeating(false), 260);

    const syllable = challenge.syllables[nextTaps - 1];
    if (syllable) {
      speakText(syllable, voiceEnabled, 0.9);
    }

    if (nextTaps === challenge.beats) {
      settleTimerRef.current = window.setTimeout(() => {
        if (solvedRef.current) return;
        solvedRef.current = true;
        setSolved(true);
        playSparkle(soundEnabled);
        let finished = false;
        const finishSolve = () => {
          if (finished) return;
          finished = true;
          clearAllTimers();
          onSolve({ mistakes: mistakesRef.current });
        };
        fallbackTimerRef.current = window.setTimeout(finishSolve, 1200);
        speakText(challenge.word, voiceEnabled, 0.86, finishSolve);
      }, 700);
    }
  };

  return (
    <div className={`manipulative-stack drum-stage ${solved ? 'is-solved' : ''}`}>
      {/* Word Emoji / Illustration + Audio Replay */}
      <button
        type="button"
        className="picture-speaker-card drum-word-header"
        onClick={() => speakText(challenge.word, voiceEnabled, 0.86)}
        aria-label={`Kuuntele sana ${challenge.word}`}
      >
        {(() => {
          const illus = illustrationForWordOrEmoji(challenge.word, challenge.emoji);
          return illus ? (
            <img
              src={illus.src}
              alt={illus.alt}
              className="choice-illus-img is-large"
              draggable={false}
            />
          ) : (
            <span className="huge-emoji">{challenge.emoji}</span>
          );
        })()}
        <Volume2 size={20} className="cyan-text" />
      </button>

      {/* Revealed Syllable Strip */}
      <div className="drum-syllable-strip" aria-live="polite">
        {challenge.syllables.map((syl, idx) => {
          const isLit = idx < taps;
          return (
            <span
              key={`${syl}-${idx}`}
              className={`drum-syllable-pill ${isLit ? 'is-lit' : ''}`}
            >
              {isLit ? syl : '•'}
            </span>
          );
        })}
      </div>

      {/* Big Tactile Cosmic Drum */}
      <button
        type="button"
        disabled={locked || solved}
        className={`rhythm-drum-btn ${beating ? 'is-beating' : ''} ${
          nudging ? 'is-nudge' : ''
        } ${solved ? 'is-done' : ''}`}
        onClick={handleDrumTap}
        aria-label="Rumpauta tavu"
      >
        <span className="rhythm-drum-ripple" aria-hidden="true" />
        <span className="rhythm-drum-icon" aria-hidden="true">
          🥁
        </span>
        <span className="rhythm-drum-count">
          {Math.min(taps, challenge.beats)}
        </span>
      </button>

      {/* Beat Indicator Dots */}
      <div className="drum-beat-dots" aria-hidden="true">
        {Array.from({ length: challenge.beats }, (_, idx) => (
          <span
            key={idx}
            className={`drum-beat-dot ${idx < taps ? 'is-lit' : ''} ${
              nudging ? 'is-overflow' : ''
            }`}
          />
        ))}
      </div>
      {mistakes > 0 && <span className="sr-only">Yrityksiä: {mistakes}</span>}
    </div>
  );
};

// =========================================================================
// 3. SAKSILEIKKURI (Interactive Finnish Syllable Slicer)
// =========================================================================
export const SyllableSliceView: React.FC<
  LiteracyToyBaseProps & { challenge: SyllableSliceChallenge }
> = ({ challenge, soundEnabled, voiceEnabled, locked, onSolve }) => {
  const [cutGaps, setCutGaps] = useState<Set<number>>(() => new Set());
  const [shakeGap, setShakeGap] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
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
    setCutGaps(new Set());
    setShakeGap(null);
    setMistakes(0);
    setSolved(false);
    return clearTimers;
  }, [challenge.id]);

  // Required cut indices: gap index `i` sits between letter `i` and letter `i + 1`
  const requiredCuts = useMemo(() => {
    const cuts = new Map<number, number>(); // gapIdx -> index of syllable ending at this cut
    let cursor = 0;
    for (let sIdx = 0; sIdx < challenge.syllables.length - 1; sIdx++) {
      cursor += challenge.syllables[sIdx].length;
      cuts.set(cursor - 1, sIdx);
    }
    return cuts;
  }, [challenge.syllables]);

  const letters = useMemo(() => Array.from(challenge.word), [challenge.word]);

  // Group letters into visual chunks separated by active `cutGaps`
  const chunks = useMemo(() => {
    const out: Array<{ startIdx: number; chars: string[] }> = [];
    let currentStart = 0;
    let currentChars: string[] = [];
    letters.forEach((ch, idx) => {
      currentChars.push(ch);
      if (cutGaps.has(idx) || idx === letters.length - 1) {
        out.push({ startIdx: currentStart, chars: currentChars });
        currentStart = idx + 1;
        currentChars = [];
      }
    });
    return out;
  }, [letters, cutGaps]);

  const handleGapTap = (gapIdx: number) => {
    if (locked || solvedRef.current || cutGaps.has(gapIdx)) return;

    const sylIdx = requiredCuts.get(gapIdx);
    if (sylIdx !== undefined) {
      playSlice(soundEnabled);
      const nextCuts = new Set(cutGaps);
      nextCuts.add(gapIdx);
      setCutGaps(nextCuts);

      const allDone = nextCuts.size === requiredCuts.size;
      if (allDone) {
        solvedRef.current = true;
        setSolved(true);
        playSparkle(soundEnabled);
        const mistakesCount = mistakes;
        const solveDelay = window.setTimeout(() => {
          let finished = false;
          const finishSolve = () => {
            if (finished) return;
            finished = true;
            clearTimers();
            onSolve({ mistakes: mistakesCount });
          };
          const fallback = window.setTimeout(finishSolve, 1200);
          timersRef.current.push(fallback);
          speakText(challenge.word, voiceEnabled, 0.86, finishSolve);
        }, 380);
        timersRef.current.push(solveDelay);
      } else {
        const syl = challenge.syllables[sylIdx];
        if (syl) {
          speakText(syl, voiceEnabled, 0.88);
        }
      }
    } else {
      playGentleNudge(soundEnabled);
      setShakeGap(gapIdx);
      setMistakes((m) => m + 1);
      const t = window.setTimeout(() => setShakeGap(null), 420);
      timersRef.current.push(t);
    }
  };

  return (
    <div className={`manipulative-stack slice-stage ${solved ? 'is-solved' : ''}`}>
      {/* Target Emoji / Illustration + Word Audio Replay */}
      <button
        type="button"
        className="picture-speaker-card slice-word-header"
        onClick={() => speakText(challenge.word, voiceEnabled, 0.86)}
        aria-label={`Kuuntele sana ${challenge.word}`}
      >
        {(() => {
          const illus = illustrationForWordOrEmoji(challenge.word, challenge.emoji);
          return illus ? (
            <img
              src={illus.src}
              alt={illus.alt}
              className="choice-illus-img is-large"
              draggable={false}
            />
          ) : (
            <span className="huge-emoji">{challenge.emoji}</span>
          );
        })()}
        <Volume2 size={20} className="cyan-text" />
      </button>

      {/* Interactive Sliceable Word Chunks */}
      <div className="slice-chunks-row">
        {chunks.map((chunk, chunkIdx) => {
          const isSeparated = chunks.length > 1;
          return (
            <React.Fragment key={chunk.startIdx}>
              <div
                className={`slice-chunk ${isSeparated ? 'is-cut' : ''} ${
                  solved ? 'is-complete' : ''
                }`}
              >
                {chunk.chars.map((ch, localIdx) => {
                  const globalIdx = chunk.startIdx + localIdx;
                  const hasGapAfter = localIdx < chunk.chars.length - 1;
                  return (
                    <React.Fragment key={globalIdx}>
                      <span className="slice-letter">{ch}</span>
                      {hasGapAfter && (
                        <button
                          type="button"
                          disabled={locked || solved}
                          className={`slice-gap-btn ${
                            shakeGap === globalIdx ? 'is-shake' : ''
                          }`}
                          onClick={() => handleGapTap(globalIdx)}
                          aria-label={`Katkaise kirjaimen ${ch} jälkeen`}
                        >
                          <Scissors size={14} className="slice-scissor-icon" />
                        </button>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
              {chunkIdx < chunks.length - 1 && (
                <span className="slice-divider is-cut" aria-hidden="true">
                  ·
                </span>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// =========================================================================
// 4. ELÄVÄ LAUSE (Real Finnish Decodable Sentence -> Expressive Scene Cards!)
// =========================================================================
export const SentenceDecodeView: React.FC<
  LiteracyToyBaseProps & { challenge: SentenceDecodeChallenge }
> = ({ challenge, soundEnabled, voiceEnabled, locked, onSolve }) => {
  const [activeWordIdx, setActiveWordIdx] = useState<number | null>(null);
  const [wrongIds, setWrongIds] = useState<Set<string>>(() => new Set());
  const [winId, setWinId] = useState<string | null>(null);
  const solvedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    solvedRef.current = false;
    setActiveWordIdx(null);
    setWrongIds(new Set());
    setWinId(null);
    return clearTimers;
  }, [challenge.id]);

  const handleWordTap = (word: string, idx: number) => {
    if (locked || solvedRef.current) return;
    setActiveWordIdx(idx);
    playWoodTap(soundEnabled, idx + 1);
    speakText(word.toLowerCase(), voiceEnabled, 0.86);
    const t = window.setTimeout(() => {
      setActiveWordIdx((cur) => (cur === idx ? null : cur));
    }, 650);
    timersRef.current.push(t);
  };

  const handlePlaySentence = () => {
    if (locked || solvedRef.current) return;
    clearTimers();
    speakText(challenge.fullSentence, voiceEnabled, 0.86);
    challenge.words.forEach((_, idx) => {
      const t = window.setTimeout(() => setActiveWordIdx(idx), idx * 420);
      timersRef.current.push(t);
    });
    const endT = window.setTimeout(
      () => setActiveWordIdx(null),
      challenge.words.length * 420 + 450
    );
    timersRef.current.push(endT);
  };

  const handleSceneTap = (choiceId: string) => {
    if (locked || solvedRef.current || wrongIds.has(choiceId)) return;

    if (choiceId === challenge.answerId) {
      solvedRef.current = true;
      clearTimers();
      setWinId(choiceId);
      playSparkle(soundEnabled);
      const mistakesCount = wrongIds.size;
      let finished = false;
      const finishSolve = () => {
        if (finished) return;
        finished = true;
        clearTimers();
        onSolve({ mistakes: mistakesCount });
      };
      const fallback = window.setTimeout(finishSolve, 1800);
      timersRef.current.push(fallback);
      speakText(challenge.fullSentence, voiceEnabled, 0.86, finishSolve);
    } else {
      playGentleNudge(soundEnabled);
      setWrongIds((prev) => new Set(prev).add(choiceId));
    }
  };

  return (
    <div className={`manipulative-stack sentence-stage ${winId ? 'is-solved' : ''}`}>
      {/* Tap-to-Hear Finnish Word Pills + Whole-Sentence Speaker Orb */}
      <div className="sentence-strip">
        <button
          type="button"
          className="sentence-play-btn"
          onClick={handlePlaySentence}
          aria-label="Kuuntele koko lause"
        >
          <Volume2 size={22} />
        </button>
        <div className="sentence-words-row">
          {challenge.words.map((word, idx) => (
            <button
              key={`${word}-${idx}`}
              type="button"
              disabled={locked || Boolean(winId)}
              className={`sentence-word-pill ${
                activeWordIdx === idx || Boolean(winId) ? 'is-lit' : ''
              }`}
              onClick={() => handleWordTap(word, idx)}
            >
              {word}
            </button>
          ))}
        </div>
      </div>

      {/* 3 Expressive Scene Cards */}
      <div className="sentence-scene-grid">
        {challenge.choices.map((c) => {
          const isWrong = wrongIds.has(c.id);
          const isWin = winId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              disabled={locked || isWrong || Boolean(winId)}
              className={`sentence-scene-card ${isWrong ? 'is-wrong-dim' : ''} ${
                isWin ? 'is-win-pop' : ''
              }`}
              onClick={() => handleSceneTap(c.id)}
              aria-label={c.label}
            >
              <span className="sentence-scene-emoji" aria-hidden="true">
                {c.sceneEmoji}
              </span>
              {isWin && <span className="sentence-scene-caption">{c.label}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
};
