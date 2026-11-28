import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { playGentleNudge, playPop, speakText } from '../../audio/soundEngine';
import type {
  ChoiceChallenge,
  MorphemeSnapChallenge,
  PhonicsBlendChallenge,
  PhonicsBuildChallenge,
} from '../../engine/types';
import type { SolveMeta } from './MathManipulatives';

interface BaseProps {
  soundEnabled: boolean;
  voiceEnabled: boolean;
  locked: boolean;
  onSolve: (meta: SolveMeta) => void;
}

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
  const [wrongIds, setWrongIds] = useState<Set<string>>(() => new Set());
  const [winId, setWinId] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenIdx = useRef<number>(-1);

  useEffect(() => {
    setLitIdx(-1);
    setFused(false);
    setWrongIds(new Set());
    setWinId(null);
    lastSpokenIdx.current = -1;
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
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rel = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
    const idx = Math.floor(rel * challenge.tiles.length);
    triggerIndex(idx);

    if (isEnd && lastSpokenIdx.current === challenge.tiles.length - 1) {
      // Smoothly fuse syllables & speak the whole blended word!
      setFused(true);
      window.setTimeout(() => {
        speakText(challenge.targetWord, voiceEnabled, 0.88);
      }, 260);
    }
  };

  const replayBlend = () => {
    setFused(false);
    challenge.tiles.forEach((t, idx) => {
      window.setTimeout(() => {
        setLitIdx(idx);
        playPop(soundEnabled, idx + 1);
        speakText(t.phonemeSpeak, voiceEnabled, 0.88);
      }, idx * 340);
    });
    window.setTimeout(() => {
      setFused(true);
      speakText(challenge.targetWord, voiceEnabled, 0.88);
    }, challenge.tiles.length * 340 + 180);
  };

  return (
    <div className="manipulative-stack">
      {/* Continuous Finger-Slide Track */}
      <div
        ref={trackRef}
        className={`slide-blend-track ${fused ? 'is-fused' : ''} ${litIdx === -1 ? 'show-glide-cue' : ''}`}
        onPointerDown={(e) => {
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
          <div
            key={`${t.grapheme}-${idx}`}
            className={`slide-orb ${litIdx >= idx || fused ? 'is-lit' : ''}`}
          >
            {t.grapheme}
          </div>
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

      {/* Error-Correcting Picture Cards (auto-advances on right tap!) */}
      <div className={`choice-grid cols-${challenge.choices.length <= 2 ? '2' : '2'}`}>
        {challenge.choices.map((c) => {
          const isWrong = wrongIds.has(c.id);
          const isWin = winId === c.id;
          return (
            <div key={c.id} className="choice-card-wrap">
              <button
                type="button"
                disabled={locked || isWrong}
                className={`choice-tile picture-choice ${isWrong ? 'is-wrong-dim' : ''} ${
                  isWin ? 'is-win-pop' : ''
                }`}
                onClick={() => {
                  if (c.id === challenge.answerId) {
                    setWinId(c.id);
                    onSolve({ mistakes: wrongIds.size });
                  } else {
                    playGentleNudge(soundEnabled);
                    speakText(c.word, voiceEnabled, 0.9);
                    setWrongIds((prev) => new Set(prev).add(c.id));
                  }
                }}
              >
                <span className="choice-emoji">{c.emoji}</span>
              </button>
              <button
                type="button"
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

  useEffect(() => {
    setPlacedIds([]);
    setShakeTileId(null);
    setMistakes(0);
  }, [challenge.id]);

  const placedTiles = placedIds
    .map((id) => challenge.bankTiles.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const tryPlaceTile = (tile: { id: string; grapheme: string; phonemeSpeak: string }) => {
    if (locked || placedIds.includes(tile.id)) return;
    const nextSlotIdx = placedIds.length;
    if (nextSlotIdx >= challenge.solutionTiles.length) return;

    const expectedGrapheme = challenge.solutionTiles[nextSlotIdx];
    if (tile.grapheme === expectedGrapheme) {
      // Magnetic snap in!
      const nextPlaced = [...placedIds, tile.id];
      setPlacedIds(nextPlaced);
      playPop(soundEnabled, nextSlotIdx + 2);
      speakText(tile.phonemeSpeak, voiceEnabled, 0.9);

      if (nextPlaced.length === challenge.solutionTiles.length) {
        // Auto-complete the exact instant the final syllable snaps into place!
        window.setTimeout(() => {
          onSolve({ mistakes });
        }, 320);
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
    <div className="manipulative-stack">
      <button
        type="button"
        className="picture-speaker-card"
        onClick={() => speakText(challenge.speakWord, voiceEnabled, 0.85)}
      >
        <span className="huge-emoji">{challenge.emoji}</span>
        <Volume2 size={20} className="cyan-text" />
      </button>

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
              disabled={locked || used}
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

  useEffect(() => {
    setSelected(challenge.slots.map(() => null));
    setShakeKey(null);
    setMistakes(0);
  }, [challenge.id, challenge.slots]);

  const handlePick = (slotIdx: number, opt: string) => {
    if (locked) return;
    if (opt === challenge.solution[slotIdx]) {
      playPop(soundEnabled, slotIdx + 2);
      const next = [...selected];
      next[slotIdx] = opt;
      setSelected(next);

      if (next.every((v, i) => v === challenge.solution[i])) {
        speakText(challenge.resultingWord, voiceEnabled, 0.9);
        window.setTimeout(() => onSolve({ mistakes }), 320);
      }
    } else {
      playGentleNudge(soundEnabled);
      setShakeKey(`${slotIdx}-${opt}`);
      setMistakes((m) => m + 1);
      window.setTimeout(() => setShakeKey(null), 400);
    }
  };

  return (
    <div className="manipulative-stack">
      <div className="clue-card">{challenge.clue}</div>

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
                  disabled={locked || active}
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

  useEffect(() => {
    setWrongIds(new Set());
    setFirstConfusion(null);
    setWinId(null);
    setLitRows(0);
  }, [challenge.id]);

  // Dynamic Visual Scaffolding: show multiplication/division star array on scaffoldLevel=2 OR after a mistake!
  const showVisualArray =
    Boolean(challenge.visualArray) && (scaffoldLevel === 2 || wrongIds.size > 0);

  return (
    <div className="manipulative-stack">
      {challenge.visualBadge && (
        <button
          type="button"
          className="visual-badge-card"
          onClick={() => {
            if (challenge.audioWord) {
              speakText(challenge.audioWord, voiceEnabled, 0.85);
            } else if (challenge.spokenPrompt) {
              speakText(challenge.spokenPrompt, voiceEnabled, 0.88);
            }
          }}
        >
          <div className="visual-badge-main">{challenge.visualBadge}</div>
          {challenge.audioWord && <Volume2 size={20} className="cyan-text" />}
        </button>
      )}

      {/* Conceptual Multiplication / Division Visual Array (Tap rows to skip-count!) */}
      {showVisualArray && challenge.visualArray && (
        <div className="scaffold-array-box">
          {Array.from({ length: challenge.visualArray.rows }, (_, r) => {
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
          })}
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
                {c.emoji && <span className="choice-emoji">{c.emoji}</span>}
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
