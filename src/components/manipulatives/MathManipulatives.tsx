import React, { useEffect, useRef, useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import { playBundleChime, playGentleNudge, playPop, playTap } from '../../audio/soundEngine';
import {
  AnimalSprite,
  BerryToken,
  hashSeed,
  pickAnimalForSeed,
  pickAnimalPair,
} from '../animals/AnimalCast';
import type {
  ArrayBuilderChallenge,
  BalanceScaleChallenge,
  CompareQuantityChallenge,
  CuisenaireChallenge,
  DotSubitizeChallenge,
  FractionBarChallenge,
  NumberLineChallenge,
  PlaceValueChallenge,
  ScaffoldLevel,
  TenFrameChallenge,
} from '../../engine/types';

export interface SolveMeta {
  mistakes: number;
  confusion?: { expected: string; chosen: string };
}

interface BaseProps {
  soundEnabled: boolean;
  scaffoldLevel: ScaffoldLevel;
  locked: boolean;
  /** Called automatically the instant the child solves the manipulative (0 extra Check/Continue clicks!) */
  onSolve: (meta: SolveMeta) => void;
}

const ROD_COLORS: Record<number, string> = {
  1: '#e2e8f0',
  2: '#fb7185',
  3: '#34d399',
  4: '#a78bfa',
  5: '#ffd166',
  6: '#2dd4bf',
  7: '#38bdf8',
  8: '#f472b6',
  9: '#818cf8',
  10: '#fb923c',
};

// =========================================================================
// 1. PROPORTIONAL CUISENAIRE BARS (Embodied Magnitude + Multiplication! Zero Check Button!)
// =========================================================================
export const CuisenaireBarView: React.FC<BaseProps & { challenge: CuisenaireChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSolve,
}) => {
  const [placedRods, setPlacedRods] = useState<number[]>([]);
  const [bounceRod, setBounceRod] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);

  useEffect(() => {
    setPlacedRods([]);
    setBounceRod(null);
    setMistakes(0);
  }, [challenge.id]);

  const currentTotal =
    challenge.givenLength + placedRods.reduce((acc, v) => acc + v, 0);

  const handleRodTap = (len: number) => {
    if (locked) return;
    const nextTotal = currentTotal + len;

    // If repeatEqualRod (multiplication!), only allow matching equal rod length
    if (challenge.repeatEqualRod && len !== challenge.repeatEqualRod.rodLength) {
      playGentleNudge(soundEnabled);
      setBounceRod(len);
      setMistakes((m) => m + 1);
      window.setTimeout(() => setBounceRod(null), 420);
      return;
    }

    if (nextTotal > challenge.targetLength) {
      // Physically overflows the bar! Bounce gently back so she feels length magnitude.
      playGentleNudge(soundEnabled);
      setBounceRod(len);
      setMistakes((m) => m + 1);
      window.setTimeout(() => setBounceRod(null), 420);
      return;
    }

    const nextRods = [...placedRods, len];
    setPlacedRods(nextRods);
    playPop(soundEnabled, nextRods.length + 1);

    if (nextTotal === challenge.targetLength) {
      onSolve({ mistakes });
    }
  };

  return (
    <div className="manipulative-stack">
      {challenge.equationLabel && (
        <div className="equation-pill">{challenge.equationLabel}</div>
      )}

      {/* Target Reference Bar */}
      <div className="cuis-track-group">
        <div className="cuis-target-bar">
          <span className="cuis-target-num">{challenge.targetLength}</span>
          <div
            className="cuis-notches"
            style={{ gridTemplateColumns: `repeat(${challenge.targetLength}, 1fr)` }}
          >
            {Array.from({ length: challenge.targetLength }, (_, i) => (
              <span key={i} className="cuis-notch" />
            ))}
          </div>
        </div>

        {/* Child's Snap Rail */}
        <div className="cuis-rail">
          {challenge.givenLength > 0 && (
            <div
              className="cuis-rod is-given"
              style={{
                width: `${(challenge.givenLength / challenge.targetLength) * 100}%`,
                backgroundColor: ROD_COLORS[challenge.givenLength] ?? '#ffd166',
              }}
            >
              {challenge.givenLength}
            </div>
          )}

          {placedRods.map((len, idx) => (
            <button
              key={idx}
              type="button"
              disabled={locked}
              className="cuis-rod is-placed"
              style={{
                width: `${(len / challenge.targetLength) * 100}%`,
                backgroundColor: ROD_COLORS[len] ?? '#5ce1e6',
              }}
              onClick={() => {
                playTap(soundEnabled);
                setPlacedRods((prev) => prev.filter((_, i) => i !== idx));
              }}
            >
              {len}
            </button>
          ))}
        </div>
      </div>

      {/* Tactile Rod Tray */}
      <div className="cuis-tray">
        {challenge.trayRods.map((len, idx) => (
          <button
            key={`${len}-${idx}`}
            type="button"
            disabled={locked}
            className={`cuis-tray-rod ${bounceRod === len ? 'is-shake' : ''}`}
            style={{
              width: `${Math.max(54, Math.min(200, len * 26))}px`,
              backgroundColor: ROD_COLORS[len] ?? '#5ce1e6',
            }}
            onClick={() => handleRodTap(len)}
          >
            {len}
          </button>
        ))}
      </div>
    </div>
  );
};

// =========================================================================
// 2. TEN-FRAME (Auto-Completing with Settle Anti-Mash!)
// =========================================================================
export const TenFrameView: React.FC<BaseProps & { challenge: TenFrameChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSolve,
}) => {
  const [added, setAdded] = useState<number>(0);
  const [mistakes, setMistakes] = useState(0);
  const settleTimer = useRef<number | null>(null);

  useEffect(() => {
    setAdded(0);
    setMistakes(0);
    if (settleTimer.current) window.clearTimeout(settleTimer.current);
    return () => {
      if (settleTimer.current) window.clearTimeout(settleTimer.current);
    };
  }, [challenge.id]);

  const total = challenge.initialCount + added;
  const maxAdd = challenge.frameSize - challenge.initialCount;
  const friendId = pickAnimalForSeed(challenge.id);
  const isFed = total === challenge.targetTotal;

  const handleCellTap = (slotIndex: number) => {
    if (locked || slotIndex < challenge.initialCount) return;
    if (settleTimer.current) window.clearTimeout(settleTimer.current);

    const desiredAdded = slotIndex + 1 - challenge.initialCount;
    const nextAdded = desiredAdded === added ? added - 1 : desiredAdded;
    const clamped = Math.max(0, Math.min(maxAdd, nextAdded));
    const nextTotal = challenge.initialCount + clamped;

    setAdded(clamped);
    playPop(soundEnabled, slotIndex);

    // Instant completion for "fill full frame" (Make 5 / Make 10); brief 480ms settle for open totals
    if (nextTotal === challenge.targetTotal) {
      const delay = challenge.targetTotal === challenge.frameSize ? 140 : 480;
      settleTimer.current = window.setTimeout(() => {
        onSolve({ mistakes });
      }, delay);
    } else if (nextTotal > challenge.targetTotal) {
      setMistakes((m) => m + 1);
      playGentleNudge(soundEnabled);
    }
  };

  const renderFrame = (startIdx: number, size: number) => (
    <div className="ten-frame-grid" key={startIdx}>
      {Array.from({ length: size }, (_, i) => {
        const idx = startIdx + i;
        const isInitial = idx < challenge.initialCount;
        const isAdded = !isInitial && idx < total;
        return (
          <button
            key={idx}
            type="button"
            disabled={locked || isInitial}
            onClick={() => handleCellTap(idx)}
            className={`ten-frame-cell ${isInitial ? 'is-initial' : ''} ${isAdded ? 'is-added' : ''}`}
            aria-label={`Ruutu ${idx + 1}`}
          >
            {(isInitial || isAdded) && (
              <BerryToken
                size={40}
                className={isInitial ? 'is-initial-berry' : 'is-added-berry'}
              />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="manipulative-stack">
      <div className="animal-feeding-header">
        <AnimalSprite
          id={friendId}
          size={72}
          mood={isFed ? 'happy' : 'idle'}
          showHearts={isFed}
        />
        <div className="equation-pill animal-target-pill">
          {challenge.equationHint ? (
            challenge.equationHint
          ) : (
            <span className="target-berry-row">
              <span>{challenge.targetTotal}</span>
              <BerryToken size={26} />
            </span>
          )}
        </div>
      </div>

      <div className="ten-frames-wrap">
        {challenge.frameSize === 5 && renderFrame(0, 5)}
        {challenge.frameSize === 10 && renderFrame(0, 10)}
        {challenge.frameSize === 20 && (
          <>
            {renderFrame(0, 10)}
            {renderFrame(10, 10)}
          </>
        )}
      </div>

      <div className="count-pill animal-count-pill">
        <BerryToken size={22} /> {total}
      </div>
    </div>
  );
};

// =========================================================================
// 3. DOT SUBITIZING (Error-Correcting 1-Tap Auto-Advance!)
// =========================================================================
export const DotSubitizeView: React.FC<BaseProps & { challenge: DotSubitizeChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSolve,
}) => {
  const [hidden, setHidden] = useState(false);
  const [wrongSet, setWrongSet] = useState<Set<number>>(() => new Set());
  const [correctHit, setCorrectHit] = useState(false);

  useEffect(() => {
    setHidden(false);
    setWrongSet(new Set());
    setCorrectHit(false);
    if (challenge.flashMs > 0) {
      const t = window.setTimeout(() => setHidden(true), challenge.flashMs);
      return () => window.clearTimeout(t);
    }
  }, [challenge.id, challenge.flashMs]);

  const peekAgain = () => {
    playTap(soundEnabled);
    setHidden(false);
    if (challenge.flashMs > 0) {
      window.setTimeout(() => setHidden(true), challenge.flashMs);
    }
  };

  const subitizeAnimal = pickAnimalForSeed(challenge.id);
  const useBerries = hashSeed(challenge.id) % 3 === 0;

  return (
    <div className="manipulative-stack">
      <div className={`dot-card storybook-dot-card ${correctHit ? 'is-win' : ''}`}>
        {!hidden ? (
          challenge.dots.map((d, idx) => (
            <div
              key={idx}
              className={`subitize-dot is-illustrated ${correctHit ? 'is-hop' : ''}`}
              style={{ left: `${d.x}%`, top: `${d.y}%` }}
            >
              {useBerries ? (
                <BerryToken size={46} />
              ) : (
                <AnimalSprite
                  id={subitizeAnimal}
                  size={54}
                  mood={correctHit ? 'happy' : 'idle'}
                />
              )}
            </div>
          ))
        ) : (
          <button type="button" className="peek-btn" onClick={peekAgain}>
            <Eye size={24} />
          </button>
        )}
      </div>

      <div className={`choice-grid cols-${Math.min(4, challenge.choices.length)}`}>
        {challenge.choices.map((num) => {
          const isWrong = wrongSet.has(num);
          const isWin = correctHit && num === challenge.answer;
          return (
            <button
              key={num}
              type="button"
              disabled={locked || isWrong}
              className={`choice-tile big-number ${isWrong ? 'is-wrong-dim' : ''} ${isWin ? 'is-win-pop' : ''}`}
              onClick={() => {
                if (num === challenge.answer) {
                  setCorrectHit(true);
                  onSolve({ mistakes: wrongSet.size });
                } else {
                  playGentleNudge(soundEnabled);
                  setHidden(false); // Reveal dots if they were flashed!
                  setWrongSet((prev) => new Set(prev).add(num));
                }
              }}
            >
              {num}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// =========================================================================
// 4. COMPARE (Direct-Tap Bigger Side or Equal — Zero Backwards Arrow Trap!)
// =========================================================================
export const CompareView: React.FC<BaseProps & { challenge: CompareQuantityChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSolve,
}) => {
  const [wrongSet, setWrongSet] = useState<Set<string>>(() => new Set());
  const [correctHit, setCorrectHit] = useState(false);

  useEffect(() => {
    setWrongSet(new Set());
    setCorrectHit(false);
  }, [challenge.id]);

  const handlePick = (sym: '<' | '=' | '>') => {
    if (locked || correctHit || wrongSet.has(sym)) return;
    if (sym === challenge.answer) {
      setCorrectHit(true);
      onSolve({ mistakes: wrongSet.size });
    } else {
      playGentleNudge(soundEnabled);
      setWrongSet((prev) => new Set(prev).add(sym));
    }
  };

  const [leftAnimal, rightAnimal] = pickAnimalPair(challenge.id);

  const renderSideButton = (
    side: 'left' | 'right',
    count: number,
    visual: 'dots' | 'number' | 'fraction'
  ) => {
    // Left side bigger => '>'; Right side bigger => '<'
    const sym: '>' | '<' = side === 'left' ? '>' : '<';
    const isWrong = wrongSet.has(sym);
    const isWin =
      correctHit && (challenge.answer === sym || challenge.answer === '=');
    const animalId = side === 'left' ? leftAnimal : rightAnimal;

    return (
      <button
        type="button"
        disabled={locked || isWrong}
        aria-label={side === 'left' ? 'Vasen puoli on suurempi' : 'Oikea puoli on suurempi'}
        onClick={() => handlePick(sym)}
        className={`compare-box is-tappable storybook-compare-box ${isWrong ? 'is-wrong-dim' : ''} ${
          isWin ? 'is-win-pop' : ''
        }`}
      >
        <div className="compare-animal-head">
          <AnimalSprite
            id={animalId}
            size={74}
            mood={isWin ? 'happy' : 'idle'}
            showHearts={isWin}
          />
        </div>
        {visual === 'dots' ? (
          <div className="compare-dots">
            {Array.from({ length: count }, (_, i) => (
              <BerryToken key={i} size={32} className="compare-berry" />
            ))}
          </div>
        ) : (
          <div className="compare-big-num">{count}</div>
        )}
      </button>
    );
  };

  const equalWrong = wrongSet.has('=');
  const equalWin = correctHit && challenge.answer === '=';

  return (
    <div className="manipulative-stack">
      <div className="compare-stage">
        {renderSideButton('left', challenge.leftCount, challenge.leftVisual)}

        <div className={`compare-slot ${correctHit ? 'is-solved' : ''}`}>
          {correctHit ? (
            <span className="compare-solved-sym" aria-hidden="true">
              {challenge.answer}
            </span>
          ) : (
            <span className="compare-vs-dot" aria-hidden="true">
              ?
            </span>
          )}
        </div>

        {renderSideButton('right', challenge.rightCount, challenge.rightVisual)}
      </div>

      <button
        type="button"
        disabled={locked || equalWrong}
        aria-label="Yhtä paljon"
        onClick={() => handlePick('=')}
        className={`compare-equal-btn ${equalWrong ? 'is-wrong-dim' : ''} ${
          equalWin ? 'is-win-pop' : ''
        }`}
      >
        <span className="compare-equal-sym">=</span>
        <span className="compare-equal-label">Yhtä paljon</span>
      </button>
    </div>
  );
};

// =========================================================================
// 5. NUMBER LINE (1-Tap Error-Correcting Hop — Zero Check Button!)
// =========================================================================
export const NumberLineView: React.FC<BaseProps & { challenge: NumberLineChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSolve,
}) => {
  const [selected, setSelected] = useState<number | null>(null);
  const [wrongTicks, setWrongTicks] = useState<Set<number>>(() => new Set());
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelected(null);
    setWrongTicks(new Set());
    const el = scrollRef.current;
    if (el) {
      const span = Math.max(1, challenge.max - challenge.min);
      const ratio = (challenge.start - challenge.min) / span;
      const targetScroll = Math.max(0, ratio * el.scrollWidth - el.clientWidth / 2);
      el.scrollTo({ left: targetScroll, behavior: 'smooth' });
    }
  }, [challenge.id, challenge.start, challenge.min, challenge.max]);

  const ticks = Array.from(
    { length: challenge.max - challenge.min + 1 },
    (_, i) => challenge.min + i
  );
  const jumpDir = challenge.jump < 0 ? '←' : '→';

  return (
    <div className="manipulative-stack">
      <div className="equation-pill">
        <span className="gold-text">{challenge.start}</span>{' '}
        <span className="cyan-text">
          {jumpDir} {Math.abs(challenge.jump)}
        </span>
      </div>

      <div className="number-line-scroll" ref={scrollRef}>
        <div className="number-line-track">
          {ticks.map((val) => {
            const isStart = val === challenge.start;
            const isSelected = val === selected;
            const isWrong = wrongTicks.has(val);
            const isZero = val === 0;
            const isLandmark = val % 5 === 0;
            const inPath =
              selected !== null &&
              ((val > Math.min(challenge.start, selected) &&
                val < Math.max(challenge.start, selected)) ||
                isSelected);

            return (
              <button
                key={val}
                type="button"
                disabled={locked || isWrong}
                onClick={() => {
                  if (val === challenge.answer) {
                    setSelected(val);
                    playPop(soundEnabled, 6);
                    onSolve({ mistakes: wrongTicks.size });
                  } else {
                    playGentleNudge(soundEnabled);
                    setWrongTicks((prev) => new Set(prev).add(val));
                  }
                }}
                className={`nl-tick ${isStart ? 'is-start' : ''} ${isSelected ? 'is-selected' : ''} ${
                  isWrong ? 'is-wrong-dim' : ''
                } ${isZero ? 'is-zero' : ''} ${isLandmark ? 'is-landmark' : ''} ${
                  inPath ? 'in-path' : ''
                }`}
              >
                <span className="nl-marker">
                  {isStart ? '★' : isSelected ? '●' : ''}
                </span>
                <span className="nl-bar" />
                <span className="nl-num">{val}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 6. PLACE VALUE (2-Tap Montessori 10-Rod & Cube Rack + DragonBox 10-Niputus!)
// =========================================================================
export const PlaceValueView: React.FC<BaseProps & { challenge: PlaceValueChallenge }> = ({
  challenge,
  soundEnabled,
  scaffoldLevel,
  locked,
  onSolve,
}) => {
  const [tens, setTens] = useState(challenge.initialTens ?? 0);
  const [ones, setOnes] = useState(challenge.initialOnes ?? 0);
  const [solved, setSolved] = useState(false);
  const [justBundled, setJustBundled] = useState(false);
  const settleRef = useRef<number | null>(null);
  const bundleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setTens(challenge.initialTens ?? 0);
    setOnes(challenge.initialOnes ?? 0);
    setSolved(false);
    setJustBundled(false);
    if (settleRef.current) window.clearTimeout(settleRef.current);
    if (bundleTimerRef.current) window.clearTimeout(bundleTimerRef.current);
    return () => {
      if (settleRef.current) window.clearTimeout(settleRef.current);
      if (bundleTimerRef.current) window.clearTimeout(bundleTimerRef.current);
    };
  }, [challenge.id, challenge.initialTens, challenge.initialOnes]);

  const isCarryAdd =
    challenge.mode === 'add-two-digit' &&
    (challenge.initialOnes ?? 0) + ((challenge.addend ?? 0) % 10) >= 10;
  const maxOnes = isCarryAdd ? 15 : 9;
  const canBundle = ones >= 10 && tens < 9 && !locked && !solved;

  const applySelection = (nextT: number, nextO: number) => {
    if (locked || solved) return;
    setTens(nextT);
    setOnes(nextO);
    if (settleRef.current) window.clearTimeout(settleRef.current);
    const total = nextT * 10 + nextO;
    // Require magnetic 10-bundling whenever ones >= 10 so carry becomes a joyful hands-on moment!
    if (total === challenge.targetNumber && nextO < 10) {
      setSolved(true);
      settleRef.current = window.setTimeout(() => {
        onSolve({ mistakes: 0 });
      }, 380);
    }
  };

  const handleBundle = () => {
    if (!canBundle) return;
    playBundleChime(soundEnabled);
    setJustBundled(true);
    if (bundleTimerRef.current) window.clearTimeout(bundleTimerRef.current);
    bundleTimerRef.current = window.setTimeout(() => setJustBundled(false), 540);
    applySelection(tens + 1, ones - 10);
  };

  const currentTotal = tens * 10 + ones;
  const targetTens = Math.floor(challenge.targetNumber / 10);
  const targetOnes = challenge.targetNumber % 10;

  return (
    <div className="manipulative-stack">
      {/* Color-coded target digits on scaffoldLevel >= 1; neutral digits on mastery (scaffoldLevel === 0) */}
      {challenge.mode === 'build-number' ? (
        <div
          className={`pv-target-digits ${scaffoldLevel === 0 ? 'is-neutral' : ''}`}
          aria-hidden="true"
        >
          <span className={scaffoldLevel === 0 ? 'pv-digit-neutral' : 'pv-digit-tens'}>
            {targetTens}
          </span>
          <span className={scaffoldLevel === 0 ? 'pv-digit-neutral' : 'pv-digit-ones'}>
            {targetOnes}
          </span>
        </div>
      ) : (
        <div className="equation-pill">
          {(challenge.initialTens ?? 0) * 10 + (challenge.initialOnes ?? 0)} + {challenge.addend} ={' '}
          <span className="gold-text">{solved ? challenge.targetNumber : '?'}</span>
        </div>
      )}

      <div className="pv-rack-board">
        {/* Left: 9 Tactile 10-Rods (1 tap selects 1..9 tens!) */}
        <div className="pv-rack-panel is-tens">
          <div className="pv-rack-top">
            <span className="pv-rack-badge tens">10</span>
            <span className="pv-subtotal tens">{tens * 10}</span>
          </div>
          <div className="pv-rod-rack" role="group" aria-label="Kymppisauvat">
            {Array.from({ length: 9 }, (_, i) => {
              const count = i + 1;
              const isLit = count <= tens;
              const isNewlyBundled = justBundled && count === tens;
              return (
                <button
                  key={count}
                  type="button"
                  disabled={locked || solved}
                  aria-label={`${count * 10}`}
                  onClick={() => {
                    const next = count === tens ? count - 1 : count;
                    playPop(soundEnabled, next + 1);
                    applySelection(next, ones);
                  }}
                  className={`pv-rod-slot ${isLit ? 'is-lit' : ''} ${
                    isNewlyBundled ? 'is-bundle-pop' : ''
                  } ${solved && isLit ? 'is-win' : ''}`}
                >
                  {Array.from({ length: 10 }, (__, seg) => (
                    <span key={seg} className="pv-rod-seg" />
                  ))}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Montessori Ones Cube Grid (3×3 normal, or 15 cubes for carry 10-Niputus!) */}
        <div className="pv-rack-panel is-ones">
          <div className="pv-rack-top">
            <span className="pv-rack-badge ones">1</span>
            <span className="pv-subtotal ones">{ones}</span>
          </div>
          <div
            className={`pv-cube-grid ${isCarryAdd ? 'is-carry' : ''}`}
            role="group"
            aria-label="Ykköskuutiot"
          >
            {Array.from({ length: maxOnes }, (_, i) => {
              const count = i + 1;
              const isLit = count <= ones;
              const isCarryCube = count > 9;
              return (
                <button
                  key={count}
                  type="button"
                  disabled={locked || solved}
                  aria-label={`${count}`}
                  onClick={() => {
                    const next = count === ones ? count - 1 : count;
                    playPop(soundEnabled, next);
                    applySelection(tens, next);
                  }}
                  className={`pv-cube-slot ${isLit ? 'is-lit' : ''} ${
                    isCarryCube ? 'is-carry-cube' : ''
                  } ${solved && isLit ? 'is-win' : ''}`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* DragonBox Magnetic 10-Bundling Action Button */}
      {ones >= 10 && !solved && (
        <button
          type="button"
          disabled={!canBundle}
          className="pv-bundle-btn"
          onClick={handleBundle}
        >
          ⚡ Niputa 10 → 1 kymppi!
        </button>
      )}

      {/* Live Visual Decomposition Bar: 70 + 3 = 73 */}
      {(scaffoldLevel >= 1 || ones >= 10) && (
        <div className={`pv-sum-bar ${solved ? 'is-win-pop' : ''}`}>
          <span className="cyan-text">{tens * 10}</span>
          <span className="pv-sum-op">+</span>
          <span className="gold-text">{ones}</span>
          <span className="pv-sum-op">=</span>
          <span className="pv-sum-total">{currentTotal}</span>
        </div>
      )}
    </div>
  );
};

// =========================================================================
// 7. ARRAY BUILDER (Multiplication — Indexed Grid + 1-Tap or Drag!)
// =========================================================================
export const ArrayBuilderView: React.FC<BaseProps & { challenge: ArrayBuilderChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSolve,
}) => {
  const gridSize = 5;
  const [selRows, setSelRows] = useState(0);
  const [selCols, setSelCols] = useState(0);
  const [wrongNums, setWrongNums] = useState<Set<number>>(() => new Set());
  const [mistakes, setMistakes] = useState(0);
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    setSelRows(0);
    setSelCols(0);
    setWrongNums(new Set());
    setMistakes(0);
    setSolved(false);
  }, [challenge.id]);

  if (challenge.mode === 'count-array') {
    return (
      <div className="manipulative-stack">
        <div
          className="array-display"
          style={{ gridTemplateColumns: `repeat(${challenge.cols}, 1fr)` }}
        >
          {Array.from({ length: challenge.rows * challenge.cols }, (_, idx) => (
            <div key={idx} className="array-star-cell active">
              ★
            </div>
          ))}
        </div>
        <div className="choice-grid cols-4">
          {(challenge.choices ?? []).map((n) => {
            const isWrong = wrongNums.has(n);
            return (
              <button
                key={n}
                type="button"
                disabled={locked || isWrong}
                className={`choice-tile big-number ${isWrong ? 'is-wrong-dim' : ''}`}
                onClick={() => {
                  if (n === challenge.answer) {
                    onSolve({ mistakes: wrongNums.size });
                  } else {
                    playGentleNudge(soundEnabled);
                    setWrongNums((prev) => new Set(prev).add(n));
                  }
                }}
              >
                {n}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="manipulative-stack">
      <div className="array-with-axes">
        {/* Column numbers 1..5 */}
        <div className="array-axis-corner" />
        {Array.from({ length: gridSize }, (_, c) => (
          <div
            key={`col-${c}`}
            className={`array-axis-num ${c + 1 <= selCols ? 'is-lit' : ''}`}
          >
            {c + 1}
          </div>
        ))}

        {/* Row number + 5 cells per row */}
        {Array.from({ length: gridSize }, (_, r) => (
          <React.Fragment key={`row-${r}`}>
            <div className={`array-axis-num ${r + 1 <= selRows ? 'is-lit' : ''}`}>
              {r + 1}
            </div>
            {Array.from({ length: gridSize }, (__, c) => {
              const active = r < selRows && c < selCols;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={locked || solved}
                  className={`array-star-cell ${active ? 'active' : ''}`}
                  onClick={() => {
                    const nr = r + 1;
                    const nc = c + 1;
                    setSelRows(nr);
                    setSelCols(nc);
                    playPop(soundEnabled, r + c);
                    const exact = nr === challenge.rows && nc === challenge.cols;
                    const comm = nr === challenge.cols && nc === challenge.rows;
                    if (exact || comm) {
                      setSolved(true);
                      onSolve({ mistakes });
                    } else {
                      setMistakes((m) => m + 1);
                    }
                  }}
                >
                  {active ? '★' : '·'}
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>

      <div className={`count-pill ${solved ? 'is-win-pop' : ''}`}>
        {selRows} × {selCols} = {selRows * selCols}
      </div>
    </div>
  );
};

// =========================================================================
// 8. FRACTION BAR (1-Tap Segment Auto-Complete!)
// =========================================================================
export const FractionBarView: React.FC<BaseProps & { challenge: FractionBarChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSolve,
}) => {
  const [shaded, setShaded] = useState<number>(0);
  const [mistakes, setMistakes] = useState(0);
  const settleRef = useRef<number | null>(null);

  useEffect(() => {
    setShaded(0);
    setMistakes(0);
    if (settleRef.current) window.clearTimeout(settleRef.current);
    return () => {
      if (settleRef.current) window.clearTimeout(settleRef.current);
    };
  }, [challenge.id]);

  return (
    <div className="manipulative-stack">
      {challenge.referenceBar && (
        <div
          className="fraction-bar reference"
          style={{ gridTemplateColumns: `repeat(${challenge.referenceBar.denominator}, 1fr)` }}
        >
          {Array.from({ length: challenge.referenceBar.denominator }, (_, i) => (
            <div
              key={i}
              className={`fraction-seg ${i < challenge.referenceBar!.numerator ? 'filled-ref' : ''}`}
            />
          ))}
        </div>
      )}

      <div
        className="fraction-bar interactive"
        style={{ gridTemplateColumns: `repeat(${challenge.denominator}, 1fr)` }}
      >
        {Array.from({ length: challenge.denominator }, (_, i) => {
          const isFilled = i < shaded;
          return (
            <button
              key={i}
              type="button"
              disabled={locked}
              className={`fraction-seg ${isFilled ? 'filled' : ''}`}
              onClick={() => {
                if (settleRef.current) window.clearTimeout(settleRef.current);
                const next = i + 1 === shaded ? i : i + 1;
                setShaded(next);
                playPop(soundEnabled, i);
                if (next === challenge.targetNumerator) {
                  settleRef.current = window.setTimeout(() => onSolve({ mistakes }), 380);
                } else if (next > challenge.targetNumerator) {
                  setMistakes((m) => m + 1);
                }
              }}
              aria-label={`Pala ${i + 1}`}
            />
          );
        })}
      </div>

      <div className="count-pill">
        {shaded}/{challenge.denominator}
      </div>
    </div>
  );
};

// =========================================================================
// 9. BALANCE SCALE (Physically Tilting Causal Algebra Scale!)
// =========================================================================
export const BalanceScaleView: React.FC<BaseProps & { challenge: BalanceScaleChallenge }> = ({
  challenge,
  soundEnabled,
  scaffoldLevel,
  locked,
  onSolve,
}) => {
  const [curCoef, setCurCoef] = useState(challenge.coef);
  const [leftGems, setLeftGems] = useState(challenge.leftConst);
  const [rightGems, setRightGems] = useState(challenge.rightConst);
  const [balanceFlash, setBalanceFlash] = useState(false);
  const [wrongNums, setWrongNums] = useState<Set<number>>(() => new Set());
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCurCoef(challenge.coef);
    setLeftGems(challenge.leftConst);
    setRightGems(challenge.rightConst);
    setBalanceFlash(false);
    setWrongNums(new Set());
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, [challenge.id, challenge.coef, challenge.leftConst, challenge.rightConst]);

  const leftWeight = curCoef * challenge.answer + leftGems;
  const rightWeight = rightGems;
  const weightDiff = rightWeight - leftWeight; // > 0 => right heavier (tilted right), < 0 => left heavier (tilted left)
  const isBalanced = weightDiff === 0;
  const tiltClass =
    weightDiff > 0 ? 'is-tilted-right' : weightDiff < 0 ? 'is-tilted-left' : 'is-balanced';

  const canPeelLeft = !locked && leftGems > 0;
  const canPeelRight = !locked && rightGems > 0 && (weightDiff > 0 || leftGems > 0);
  const canSplit =
    !locked && isBalanced && leftGems === 0 && curCoef > 1 && rightGems % curCoef === 0;
  const isIsolated = curCoef === 1 && leftGems === 0 && isBalanced;
  const choicesUnlocked = isIsolated || scaffoldLevel === 0;

  const triggerBalanceFlash = () => {
    setBalanceFlash(true);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setBalanceFlash(false), 560);
  };

  const handlePeelLeft = () => {
    if (!canPeelLeft) return;
    const nextLeft = leftGems - 1;
    const nextDiff = rightGems - (curCoef * challenge.answer + nextLeft);
    setLeftGems(nextLeft);
    if (nextDiff === 0) {
      playPop(soundEnabled, 5);
      triggerBalanceFlash();
    } else {
      playPop(soundEnabled, 2);
    }
  };

  const handlePeelRight = () => {
    if (!canPeelRight) return;
    const nextRight = rightGems - 1;
    const nextDiff = nextRight - (curCoef * challenge.answer + leftGems);
    setRightGems(nextRight);
    if (nextDiff === 0) {
      playPop(soundEnabled, 5);
      triggerBalanceFlash();
    } else {
      playPop(soundEnabled, 3);
    }
  };

  const handleSplit = () => {
    if (!canSplit) return;
    playPop(soundEnabled, 6);
    setRightGems((v) => v / curCoef);
    setCurCoef(1);
    triggerBalanceFlash();
  };

  const eqLeft =
    curCoef === 1
      ? leftGems > 0
        ? `x + ${leftGems}`
        : 'x'
      : leftGems > 0
        ? `${curCoef}x + ${leftGems}`
        : `${curCoef}x`;

  const eqSymbol = isBalanced ? '=' : weightDiff > 0 ? '<' : '>';

  return (
    <div className="manipulative-stack">
      <div className={`equation-pill ${balanceFlash ? 'is-win-pop' : ''}`}>
        <span className="violet-text">{eqLeft}</span>{' '}
        <span className={`scale-eq-sym ${!isBalanced ? 'is-tilted' : ''}`}>{eqSymbol}</span>{' '}
        <span className="gold-text">{rightGems}</span>
      </div>

      <div className="scale-arena">
        <div className={`scale-beam ${tiltClass} ${balanceFlash ? 'is-balance-flash' : ''}`}>
          <button
            type="button"
            disabled={!canPeelLeft}
            onClick={handlePeelLeft}
            aria-label={`Vasen kuppi, poista yksi timantti (${leftGems} jäljellä)`}
            className={`scale-pan scale-pan-btn is-left ${canPeelLeft ? 'is-tappable' : ''} ${
              weightDiff < 0 && canPeelLeft ? 'is-invite-tap' : ''
            } ${weightDiff === 0 && leftGems > 0 ? 'is-ready-tap' : ''}`}
          >
            <div className="pan-items">
              {Array.from({ length: curCoef }, (_, i) => (
                <span key={`x-${i}`} className="mystery-box">
                  x
                </span>
              ))}
              {Array.from({ length: Math.min(leftGems, 12) }, (_, i) => (
                <span key={`l-${i}`} className={`unit-gem ${canPeelLeft ? 'is-tappable' : ''}`}>
                  ◆
                </span>
              ))}
            </div>
            <div className="pan-plate" />
          </button>

          <div
            className={`scale-eq ${balanceFlash ? 'is-balance-flash' : ''} ${
              !isBalanced ? 'is-tilted' : ''
            }`}
            aria-hidden="true"
          >
            {balanceFlash ? '⚖️' : eqSymbol}
          </div>

          <button
            type="button"
            disabled={!canPeelRight}
            onClick={handlePeelRight}
            aria-label={`Oikea kuppi, poista yksi timantti (${rightGems} jäljellä)`}
            className={`scale-pan scale-pan-btn is-right ${canPeelRight ? 'is-tappable' : ''} ${
              weightDiff > 0 && canPeelRight ? 'is-invite-tap' : ''
            }`}
          >
            <div className="pan-items">
              {rightGems <= 15 ? (
                Array.from({ length: rightGems }, (_, i) => (
                  <span
                    key={`r-${i}`}
                    className={`unit-gem ${canPeelRight ? 'is-tappable' : ''}`}
                  >
                    ◆
                  </span>
                ))
              ) : (
                <span className="gem-big-pill">◆ × {rightGems}</span>
              )}
            </div>
            <div className="pan-plate" />
          </button>
        </div>
        <div className="scale-fulcrum">▲</div>
      </div>

      <div className="scale-actions">
        {leftGems > 0 && (
          <button
            type="button"
            className={`btn-secondary scale-peel-btn ${weightDiff < 0 ? 'is-invite-btn' : ''}`}
            disabled={!canPeelLeft}
            onClick={handlePeelLeft}
          >
            ← − 1 ◆
          </button>
        )}

        {weightDiff > 0 && canPeelRight && (
          <button
            type="button"
            className="btn-secondary scale-peel-btn is-invite-btn"
            disabled={!canPeelRight}
            onClick={handlePeelRight}
          >
            − 1 ◆ →
          </button>
        )}

        {challenge.coef > 1 && (
          <button
            type="button"
            className={`btn-secondary scale-split-btn ${canSplit ? 'is-invite-btn' : ''}`}
            disabled={!canSplit}
            onClick={handleSplit}
          >
            ÷ {curCoef}
          </button>
        )}

        {(leftGems !== challenge.leftConst ||
          rightGems !== challenge.rightConst ||
          curCoef !== challenge.coef) && (
          <button
            type="button"
            className="btn-ghost icon-only"
            disabled={locked}
            onClick={() => {
              playTap(soundEnabled);
              setCurCoef(challenge.coef);
              setLeftGems(challenge.leftConst);
              setRightGems(challenge.rightConst);
              setBalanceFlash(false);
            }}
            aria-label="Alusta"
          >
            <RotateCcw size={18} />
          </button>
        )}
      </div>

      <div
        className={`choice-grid cols-4 scale-choices ${
          !choicesUnlocked ? 'is-locked-choices' : ''
        }`}
      >
        {challenge.choices.map((n) => {
          const isWrong = wrongNums.has(n);
          return (
            <button
              key={n}
              type="button"
              disabled={locked || isWrong || !choicesUnlocked}
              className={`choice-tile big-number ${isWrong ? 'is-wrong-dim' : ''}`}
              onClick={() => {
                if (!choicesUnlocked) return;
                if (n === challenge.answer) {
                  onSolve({ mistakes: wrongNums.size });
                } else {
                  playGentleNudge(soundEnabled);
                  setWrongNums((prev) => new Set(prev).add(n));
                }
              }}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
};
