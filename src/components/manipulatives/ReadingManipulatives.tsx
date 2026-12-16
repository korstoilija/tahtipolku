import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { playGentleNudge, playPop, playSlice, speakText } from '../../audio/soundEngine';
import type {
  ChoiceChallenge,
  MorphemeSnapChallenge,
  PhonicsBlendChallenge,
  PhonicsBuildChallenge,
} from '../../engine/types';
import type { SolveMeta } from './MathManipulatives';
import { illustrationForWordOrEmoji } from '../animals/AnimalCast';

interface BaseProps {
  soundEnabled: boolean;
  voiceEnabled: boolean;
  locked: boolean;
  onSolve: (meta: SolveMeta) => void;
}

type SemanticAnimClass = 'anim-rocket' | 'anim-wind' | 'anim-sun' | 'anim-bounce';

function getSemanticAnimClass(word: string): SemanticAnimClass {
  const w = word.toLowerCase();
  if (/(raketti|juna|auto|vene)/.test(w)) return 'anim-rocket';
  if (/(tuuli|pilvi|sade|sateen|lumi|lumihiutale)/.test(w)) return 'anim-wind';
  if (/(aurinko|auringon|tähti|valo|tuli|uuni|lamppu|kuu)/.test(w)) return 'anim-sun';
  return 'anim-bounce';
}

function extractLeadingEmoji(text: string): string {
  const firstToken = text.trim().split(/\s+/)[0] ?? '';
  return /[^\x00-\x7F]/.test(firstToken) && !/^[a-zA-ZäöåÄÖÅ]+$/.test(firstToken)
    ? firstToken
    : '✨';
}

const SemanticPayoffStage: React.FC<{ word: string; emoji: string }> = ({ word, emoji }) => {
  const animClass = getSemanticAnimClass(word);
  const illus = illustrationForWordOrEmoji(word, emoji);
  return (
    <div className={`semantic-payoff-stage ${animClass}`} aria-live="polite">
      {illus ? (
        <img
          src={illus.src}
          alt={illus.alt}
          className="semantic-payoff-illus"
          draggable={false}
        />
      ) : (
        <span className="semantic-payoff-emoji" aria-hidden="true">
          {emoji}
        </span>
      )}
      <span className="semantic-payoff-word">{word}</span>
    </div>
  );
};

// =========================================================================
// 1. FINGER-SLIDE FINNISH SYLLABLE BLENDER (Liukuminen — Glide across orbs!)
// =========================================================================
export const PhonicsBlendView: React.FC<BaseProps & { challenge: PhonicsBlendChallenge }> = ({
  challenge,
  soundEnabled,
  voiceEnabled,
  locked,
  onSolve,
}) => {
  const [litIdx, setLitIdx] = useState<number>(-1);
  const [fused, setFused] = useState(false);
  const [hasBlended, setHasBlended] = useState(false);
  const [wrongIds, setWrongIds] = useState<Set<string>>(() => new Set());
  const [winId, setWinId] = useState<string | null>(null);
  const [payoff, setPayoff] = useState<{ word: string; emoji: string } | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenIdx = useRef<number>(-1);
  const timersRef = useRef<number[]>([]);
  const solvedRef = useRef(false);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    solvedRef.current = false;
    setLitIdx(-1);
    setFused(false);
    setHasBlended(false);
    setWrongIds(new Set());
    setWinId(null);
    setPayoff(null);
    lastSpokenIdx.current = -1;
    return clearTimers;
  }, [challenge.id]);

  const triggerIndex = (idx: number) => {
    if (idx < 0 || idx >= challenge.tiles.length) return;
    if (lastSpokenIdx.current === idx) return;
    lastSpokenIdx.current = idx;
    setLitIdx(idx);
    playPop(soundEnabled, idx + 1);
    speakText(challenge.tiles[idx].phonemeSpeak, voiceEnabled, 0.88);
  };

  const handleTrackPointer = (clientX: number, isEnd = false) => {
    if (locked || solvedRef.current) return;
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rel = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
    const idx = Math.floor(rel * challenge.tiles.length);
    triggerIndex(idx);

    if (isEnd || idx === challenge.tiles.length - 1) {
      setHasBlended(true);
    }

    if (isEnd && lastSpokenIdx.current === challenge.tiles.length - 1) {
      // Smoothly fuse syllables & speak the whole blended word!
      setFused(true);
      const t = window.setTimeout(() => {
        speakText(challenge.targetWord, voiceEnabled, 0.88);
      }, 260);
      timersRef.current.push(t);
    }
  };

  const replayBlend = () => {
    if (locked || solvedRef.current) return;
    clearTimers();
    setFused(false);
    setHasBlended(true);
    challenge.tiles.forEach((t, idx) => {
      const timer = window.setTimeout(() => {
        setLitIdx(idx);
        playPop(soundEnabled, idx + 1);
        speakText(t.phonemeSpeak, voiceEnabled, 0.88);
      }, idx * 340);
      timersRef.current.push(timer);
    });
    const endTimer = window.setTimeout(() => {
      setFused(true);
      speakText(challenge.targetWord, voiceEnabled, 0.88);
    }, challenge.tiles.length * 340 + 180);
    timersRef.current.push(endTimer);
  };

  return (
    <div className={`manipulative-stack ${payoff ? 'has-payoff' : ''}`}>
      {payoff && <SemanticPayoffStage word={payoff.word} emoji={payoff.emoji} />}

      {/* Continuous Finger-Slide Track */}
      <div
        ref={trackRef}
        className={`slide-blend-track ${fused ? 'is-fused' : ''} ${litIdx === -1 ? 'show-glide-cue' : ''}`}
        onPointerDown={(e) => {
          if (locked || solvedRef.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          lastSpokenIdx.current = -1;
          setFused(false);
          handleTrackPointer(e.clientX, false);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 0 && e.pointerType === 'mouse') return;
          handleTrackPointer(e.clientX, false);
        }}
        onPointerUp={(e) => {
          handleTrackPointer(e.clientX, true);
          lastSpokenIdx.current = -1;
        }}
      >
        <div className="slide-track-rail" />
        {challenge.tiles.map((t, idx) => (
          <React.Fragment key={`${t.grapheme}-${idx}`}>
            <div
              className={`slide-orb ${litIdx >= idx || fused ? 'is-lit' : ''}`}
            >
              {t.grapheme}
            </div>
            {idx < challenge.tiles.length - 1 && !fused && (
              <span className="slide-orb-arrow" aria-hidden="true">
                →
              </span>
            )}
          </React.Fragment>
        ))}
        <button
          type="button"
          className="slide-replay-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={replayBlend}
          aria-label="Kuuntele liukuminen"
        >
          <Volume2 size={20} />
        </button>
      </div>

      {/* Error-Correcting Picture Cards (gently gated until child slides/blends the track!) */}
      <div
        className={`choice-grid cols-2 ${!hasBlended ? 'is-awaiting-blend' : ''}`}
      >
        {challenge.choices.map((c) => {
          const isWrong = wrongIds.has(c.id);
          const isWin = winId === c.id;
          return (
            <div key={c.id} className="choice-card-wrap">
              <button
                type="button"
                disabled={locked || isWrong || !hasBlended || Boolean(winId)}
                className={`choice-tile picture-choice ${isWrong ? 'is-wrong-dim' : ''} ${
                  isWin ? 'is-win-pop' : ''
                }`}
                onClick={() => {
                  if (!hasBlended || solvedRef.current) return;
                  if (c.id === challenge.answerId) {
                    solvedRef.current = true;
                    clearTimers();
                    setWinId(c.id);
                    setPayoff({ word: challenge.targetWord, emoji: c.emoji });
                    const mistakesCount = wrongIds.size;
                    let finished = false;
                    const finishSolve = () => {
                      if (finished) return;
                      finished = true;
                      clearTimers();
                      onSolve({ mistakes: mistakesCount });
                    };
                    const fallback = window.setTimeout(finishSolve, 1100);
                    timersRef.current.push(fallback);
                    speakText(challenge.targetWord, voiceEnabled, 0.88, finishSolve);
                  } else {
                    playGentleNudge(soundEnabled);
                    speakText(c.word, voiceEnabled, 0.9);
                    setWrongIds((prev) => new Set(prev).add(c.id));
                  }
                }}
              >
                {(() => {
                  const illus = illustrationForWordOrEmoji(c.word, c.emoji);
                  return illus ? (
                    <img
                      src={illus.src}
                      alt={illus.alt}
                      className="choice-illus-img"
                      draggable={false}
                    />
                  ) : (
                    <span className="choice-emoji">{c.emoji}</span>
                  );
                })()}
              </button>
              <button
                type="button"
                disabled={locked || !hasBlended || Boolean(winId)}
                className="card-audio-btn"
                onClick={() => speakText(c.word, voiceEnabled, 0.88)}
                aria-label={`Kuuntele ${c.word}`}
              >
                <Volume2 size={18} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// =========================================================================
// 2. MAGNETIC ELKONIN WORD BUILDER (Zero Check Button! Per-Slot Validation!)
// =========================================================================
export const PhonicsBuildView: React.FC<BaseProps & { challenge: PhonicsBuildChallenge }> = ({
  challenge,
  soundEnabled,
  voiceEnabled,
  locked,
  onSolve,
}) => {
  const [placedIds, setPlacedIds] = useState<string[]>([]);
  const [shakeTileId, setShakeTileId] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [solved, setSolved] = useState(false);
  const solvedRef = useRef(false);
  const solveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (solveTimerRef.current) window.clearTimeout(solveTimerRef.current);
    solveTimerRef.current = null;
    solvedRef.current = false;
    setPlacedIds([]);
    setShakeTileId(null);
    setMistakes(0);
    setSolved(false);
    return () => {
      if (solveTimerRef.current) window.clearTimeout(solveTimerRef.current);
    };
  }, [challenge.id]);

  const placedTiles = placedIds
    .map((id) => challenge.bankTiles.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const tryPlaceTile = (tile: { id: string; grapheme: string; phonemeSpeak: string }) => {
    if (locked || solvedRef.current || placedIds.includes(tile.id)) return;
    const nextSlotIdx = placedIds.length;
    if (nextSlotIdx >= challenge.solutionTiles.length) return;

    const expectedGrapheme = challenge.solutionTiles[nextSlotIdx];
    if (tile.grapheme === expectedGrapheme) {
      // Magnetic snap in!
      const nextPlaced = [...placedIds, tile.id];
      setPlacedIds(nextPlaced);
      playPop(soundEnabled, nextSlotIdx + 2);

      if (nextPlaced.length === challenge.solutionTiles.length) {
        // Speak the complete word & show semantic payoff without cutting off speech!
        solvedRef.current = true;
        setSolved(true);
        let finished = false;
        const finishSolve = () => {
          if (finished) return;
          finished = true;
          if (solveTimerRef.current) {
            window.clearTimeout(solveTimerRef.current);
            solveTimerRef.current = null;
          }
          onSolve({ mistakes });
        };
        solveTimerRef.current = window.setTimeout(finishSolve, 1100);
        speakText(challenge.targetWord, voiceEnabled, 0.88, finishSolve);
      } else {
        speakText(tile.phonemeSpeak, voiceEnabled, 0.9);
      }
    } else {
      // Gentle bounce-back & speak what this tile actually says (impossible to reward-hack!)
      playGentleNudge(soundEnabled);
      speakText(tile.phonemeSpeak, voiceEnabled, 0.9);
      setShakeTileId(tile.id);
      setMistakes((m) => m + 1);
      window.setTimeout(() => setShakeTileId(null), 420);
    }
  };

  return (
    <div className={`manipulative-stack ${solved ? 'has-payoff' : ''}`}>
      {solved ? (
        <SemanticPayoffStage word={challenge.targetWord} emoji={challenge.emoji} />
      ) : (
        <button
          type="button"
          className="picture-speaker-card"
          onClick={() => speakText(challenge.speakWord, voiceEnabled, 0.85)}
        >
          {(() => {
            const illus = illustrationForWordOrEmoji(challenge.targetWord, challenge.emoji);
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
      )}

      {/* Glowing Elkonin Sound Boxes */}
      <div className="phonics-slot-row">
        {challenge.solutionTiles.map((_, idx) => {
          const tile = placedTiles[idx];
          const isCurrentTarget = idx === placedIds.length;
          return (
            <div
              key={idx}
              className={`phonics-slot ${tile ? 'filled' : ''} ${
                isCurrentTarget ? 'is-active-slot' : ''
              }`}
            >
              {tile ? tile.grapheme : ''}
            </div>
          );
        })}
      </div>

      {/* Syllable / Letter Bank */}
      <div className="phonics-bank">
        {challenge.bankTiles.map((tile) => {
          const used = placedIds.includes(tile.id);
          const shaking = shakeTileId === tile.id;
          return (
            <button
              key={tile.id}
              type="button"
              disabled={locked || solved || used}
              className={`phonics-tile small ${used ? 'used' : ''} ${shaking ? 'is-shake' : ''}`}
              onClick={() => tryPlaceTile(tile)}
            >
              {tile.grapheme}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// =========================================================================
// 3. MAGNETIC MORPHEME SNAPPER (Auto-Complete — Zero Check Button!)
// =========================================================================
export const MorphemeSnapView: React.FC<BaseProps & { challenge: MorphemeSnapChallenge }> = ({
  challenge,
  soundEnabled,
  voiceEnabled,
  locked,
  onSolve,
}) => {
  const [selected, setSelected] = useState<Array<string | null>>(
    () => challenge.slots.map(() => null)
  );
  const [shakeKey, setShakeKey] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [solved, setSolved] = useState(false);
  const solvedRef = useRef(false);
  const solveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (solveTimerRef.current) window.clearTimeout(solveTimerRef.current);
    solveTimerRef.current = null;
    solvedRef.current = false;
    setSelected(challenge.slots.map(() => null));
    setShakeKey(null);
    setMistakes(0);
    setSolved(false);
    return () => {
      if (solveTimerRef.current) window.clearTimeout(solveTimerRef.current);
    };
  }, [challenge.id, challenge.slots]);

  const handlePick = (slotIdx: number, opt: string) => {
    if (locked || solvedRef.current) return;
    if (opt === challenge.solution[slotIdx]) {
      playPop(soundEnabled, slotIdx + 2);
      const next = [...selected];
      next[slotIdx] = opt;
      setSelected(next);

      if (next.every((v, i) => v === challenge.solution[i])) {
        solvedRef.current = true;
        setSolved(true);
        let finished = false;
        const finishSolve = () => {
          if (finished) return;
          finished = true;
          if (solveTimerRef.current) {
            window.clearTimeout(solveTimerRef.current);
            solveTimerRef.current = null;
          }
          onSolve({ mistakes });
        };
        solveTimerRef.current = window.setTimeout(finishSolve, 1100);
        speakText(challenge.resultingWord, voiceEnabled, 0.88, finishSolve);
      }
    } else {
      playGentleNudge(soundEnabled);
      setShakeKey(`${slotIdx}-${opt}`);
      setMistakes((m) => m + 1);
      window.setTimeout(() => setShakeKey(null), 400);
    }
  };

  return (
    <div className={`manipulative-stack ${solved ? 'has-payoff' : ''}`}>
      {solved ? (
        <SemanticPayoffStage
          word={challenge.resultingWord}
          emoji={extractLeadingEmoji(challenge.clue)}
        />
      ) : (
        <div className="clue-card">{challenge.clue}</div>
      )}

      <div className="morpheme-preview">
        {selected.map((val, idx) => (
          <span
            key={idx}
            className={`morpheme-chip slot-${challenge.slots[idx]} ${val ? 'filled' : ''}`}
          >
            {val ?? '···'}
          </span>
        ))}
        {selected.every(Boolean) && (
          <span className="morpheme-result">→ {challenge.resultingWord}</span>
        )}
      </div>

      <div className="morpheme-columns">
        {challenge.optionsPerSlot.map((opts, slotIdx) => (
          <div key={slotIdx} className="morpheme-col">
            {opts.map((opt) => {
              const active = selected[slotIdx] === opt;
              const shaking = shakeKey === `${slotIdx}-${opt}`;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={locked || solved || active}
                  className={`morpheme-option ${active ? 'active' : ''} ${shaking ? 'is-shake' : ''}`}
                  onClick={() => handlePick(slotIdx, opt)}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

// =========================================================================
// 4. ERROR-CORRECTING CHOICE VIEW (Anti-Guessing + Instant Auto-Advance!)
// =========================================================================
export const ChoiceView: React.FC<
  BaseProps & { challenge: ChoiceChallenge; scaffoldLevel?: 0 | 1 | 2 }
> = ({ challenge, soundEnabled, voiceEnabled, scaffoldLevel = 1, locked, onSolve }) => {
  const [wrongIds, setWrongIds] = useState<Set<string>>(() => new Set());
  const [firstConfusion, setFirstConfusion] = useState<string | null>(null);
  const [winId, setWinId] = useState<string | null>(null);
  const [litRows, setLitRows] = useState<number>(0);
  const [arraySplit, setArraySplit] = useState(false);

  useEffect(() => {
    setWrongIds(new Set());
    setFirstConfusion(null);
    setWinId(null);
    setLitRows(0);
    setArraySplit(false);
  }, [challenge.id]);

  const canLaserSplit = Boolean(
    challenge.visualArray &&
      challenge.visualArray.mode === 'multiply' &&
      challenge.visualArray.rows >= 6
  );

  // Dynamic Visual Scaffolding: show star array on scaffoldLevel=2, on Laser-Split learning (scaffold>=1), or after a mistake!
  const showVisualArray =
    Boolean(challenge.visualArray) &&
    (scaffoldLevel === 2 || (canLaserSplit && scaffoldLevel >= 1) || wrongIds.size > 0);

  const isRhyme = challenge.skillId === 'r-rhymes' || challenge.skillId === 'r-rhyme';
  const isInitialSound =
    challenge.skillId === 'r-first-sound' || challenge.skillId === 'r-initial';

  const initialTokens =
    isInitialSound && challenge.visualBadge
      ? challenge.visualBadge.trim().split(/\s+/)
      : [];
  const initialEmoji = initialTokens[0] ?? challenge.visualBadge ?? '';
  const initialLetter =
    initialTokens.length > 1 ? initialTokens.slice(1).join(' ') : '';
  const badgeIllus = challenge.visualBadge
    ? illustrationForWordOrEmoji(
        challenge.audioWord,
        isInitialSound ? initialEmoji : challenge.visualBadge
      )
    : null;

  const handleBadgeAudio = () => {
    if (challenge.audioWord) {
      speakText(challenge.audioWord, voiceEnabled, 0.85);
    } else if (challenge.spokenPrompt) {
      speakText(challenge.spokenPrompt, voiceEnabled, 0.88);
    }
  };

  return (
    <div className="manipulative-stack">
      {challenge.visualBadge &&
        (isRhyme ? (
          <div className="visual-badge-stage is-rhyme">
            <button
              type="button"
              className="visual-badge-card is-rhyme-card"
              onClick={handleBadgeAudio}
              aria-label={
                challenge.audioWord
                  ? `Kuuntele sana ${challenge.audioWord}`
                  : 'Kuuntele riimi'
              }
            >
              <span className="reading-cue-pill is-rhyme" aria-hidden="true">
                🎶
              </span>
              <div className="visual-badge-media">
                {badgeIllus ? (
                  <img
                    src={badgeIllus.src}
                    alt={badgeIllus.alt}
                    className="choice-illus-img is-large"
                    draggable={false}
                  />
                ) : (
                  <div className="visual-badge-main">{challenge.visualBadge}</div>
                )}
              </div>
              {challenge.audioWord && (
                <span className="visual-badge-speaker" aria-hidden="true">
                  <Volume2 size={18} />
                </span>
              )}
            </button>
            <div className="reading-match-bridge is-rhyme" aria-hidden="true">
              <span className="reading-bridge-icon">🎶</span>
              <span className="reading-bridge-arrow">↔</span>
              <span className="reading-bridge-mystery">?</span>
            </div>
          </div>
        ) : isInitialSound ? (
          <div className="visual-badge-stage is-initial">
            <button
              type="button"
              className="visual-badge-card is-initial-card"
              onClick={handleBadgeAudio}
              aria-label={
                challenge.audioWord
                  ? `Kuuntele sana ${challenge.audioWord}`
                  : 'Kuuntele alkuäänne'
              }
            >
              <span className="reading-cue-pill is-initial" aria-hidden="true">
                🔊
              </span>
              <div className="visual-badge-initial-row">
                <div className="visual-badge-media">
                  {badgeIllus ? (
                    <img
                      src={badgeIllus.src}
                      alt={badgeIllus.alt}
                      className="choice-illus-img"
                      draggable={false}
                    />
                  ) : (
                    <span className="visual-badge-emoji" aria-hidden="true">
                      {initialEmoji}
                    </span>
                  )}
                </div>
                {initialLetter && (
                  <span className="initial-letter-affordance" aria-hidden="true">
                    {initialLetter}
                  </span>
                )}
              </div>
            </button>
            <div className="reading-match-bridge is-initial" aria-hidden="true">
              <span className="reading-bridge-arrow">→</span>
              <span className="reading-bridge-mystery">
                {initialLetter ? `${initialLetter}…` : '?'}
              </span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="visual-badge-card"
            onClick={handleBadgeAudio}
          >
            {badgeIllus ? (
              <img
                src={badgeIllus.src}
                alt={badgeIllus.alt}
                className="choice-illus-img is-large"
                draggable={false}
              />
            ) : (
              <div className="visual-badge-main">{challenge.visualBadge}</div>
            )}
            {challenge.audioWord && <Volume2 size={20} className="cyan-text" />}
          </button>
        ))}

      {/* Conceptual Multiplication / Division Visual Array (Tap rows to skip-count, or Laser-Split 5 + rest!) */}
      {showVisualArray && challenge.visualArray && (
        <div className={`scaffold-array-box ${arraySplit ? 'is-split' : ''}`}>
          {canLaserSplit && (
            <button
              type="button"
              className={`array-split-btn ${arraySplit ? 'is-active' : ''}`}
              onClick={() => {
                const next = !arraySplit;
                setArraySplit(next);
                if (next) {
                  playSlice(soundEnabled);
                } else {
                  playPop(soundEnabled, 2);
                }
              }}
            >
              ✂️ Jaa osiin (5 + {challenge.visualArray.rows - 5})
            </button>
          )}

          {canLaserSplit && arraySplit ? (
            <div className="scaffold-array-split">
              {/* Top 5 × cols golden block */}
              <div className="array-split-block is-top-gold">
                <div className="array-split-rows">
                  {Array.from({ length: 5 }, (_, r) => (
                    <div key={`top-${r}`} className="array-split-row is-gold">
                      {'★'.repeat(challenge.visualArray!.cols)}
                    </div>
                  ))}
                </div>
                <div className="array-split-badge is-gold">
                  5 × {challenge.visualArray.cols} = {5 * challenge.visualArray.cols}
                </div>
              </div>

              {/* Glowing dashed laser divider */}
              <div className="array-laser-divider" aria-hidden="true">
                <span className="array-laser-line" />
                <span className="array-laser-plus">+</span>
                <span className="array-laser-line" />
              </div>

              {/* Bottom (rows - 5) × cols cyan block */}
              <div className="array-split-block is-bottom-cyan">
                <div className="array-split-rows">
                  {Array.from({ length: challenge.visualArray.rows - 5 }, (_, r) => (
                    <div key={`bot-${r}`} className="array-split-row is-cyan">
                      {'★'.repeat(challenge.visualArray!.cols)}
                    </div>
                  ))}
                </div>
                <div className="array-split-badge is-cyan">
                  {challenge.visualArray.rows - 5} × {challenge.visualArray.cols} ={' '}
                  {(challenge.visualArray.rows - 5) * challenge.visualArray.cols}
                </div>
              </div>

              {/* Distributive sum preview (no spoiler until solved!) */}
              <div className="array-split-sum">
                <span className="gold-text">{5 * challenge.visualArray.cols}</span> +{' '}
                <span className="cyan-text">
                  {(challenge.visualArray.rows - 5) * challenge.visualArray.cols}
                </span>{' '}
                = {winId ? challenge.visualArray.rows * challenge.visualArray.cols : '?'}
              </div>
            </div>
          ) : (
            Array.from({ length: challenge.visualArray.rows }, (_, r) => {
              const isLit = r < litRows || Boolean(winId);
              const rowSum = (r + 1) * challenge.visualArray!.cols;
              return (
                <button
                  key={r}
                  type="button"
                  className={`scaffold-array-row ${isLit ? 'is-lit' : ''}`}
                  onClick={() => {
                    playPop(soundEnabled, r + 1);
                    setLitRows(r + 1);
                  }}
                >
                  <span className="scaffold-row-stars">
                    {'★'.repeat(challenge.visualArray!.cols)}
                  </span>
                  {isLit && <span className="scaffold-row-sum">{rowSum}</span>}
                </button>
              );
            })
          )}
        </div>
      )}

      <div className={`choice-grid ${challenge.choices.length <= 3 ? `cols-${challenge.choices.length}` : 'cols-2'}`}>
        {challenge.choices.map((c) => {
          const isWrong = wrongIds.has(c.id);
          const isWin = winId === c.id;
          return (
            <div key={c.id} className="choice-card-wrap">
              <button
                type="button"
                disabled={locked || isWrong}
                className={`choice-tile rich-choice ${isWrong ? 'is-wrong-dim' : ''} ${
                  isWin ? 'is-win-pop' : ''
                }`}
                onClick={() => {
                  if (c.id === challenge.answerId) {
                    setWinId(c.id);
                    onSolve({
                      mistakes: wrongIds.size,
                      confusion: firstConfusion
                        ? { expected: challenge.answerId, chosen: firstConfusion }
                        : undefined,
                    });
                  } else {
                    playGentleNudge(soundEnabled);
                    if (c.speakText) speakText(c.speakText, voiceEnabled, 0.9);
                    if (!firstConfusion) setFirstConfusion(c.id);
                    setWrongIds((prev) => new Set(prev).add(c.id));
                  }
                }}
              >
                {c.emoji &&
                  (() => {
                    const illus = illustrationForWordOrEmoji(c.label ?? c.speakText, c.emoji);
                    return illus ? (
                      <img
                        src={illus.src}
                        alt={illus.alt}
                        className="choice-illus-img"
                        draggable={false}
                      />
                    ) : (
                      <span className="choice-emoji">{c.emoji}</span>
                    );
                  })()}
                {c.label && <span className="choice-main-label">{c.label}</span>}
                {c.sublabel && <span className="choice-sub-label">{c.sublabel}</span>}
              </button>
              {c.speakText && !isWrong && (
                <button
                  type="button"
                  className="card-audio-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakText(c.speakText!, voiceEnabled, 0.88);
                  }}
                  aria-label="Kuuntele vaihtoehto"
                >
                  <Volume2 size={18} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
