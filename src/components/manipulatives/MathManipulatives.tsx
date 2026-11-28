import React, { useEffect, useRef, useState } from 'react';
import { Check, Eye, Minus, Plus, RotateCcw } from 'lucide-react';
import { playPop, playTap } from '../../audio/soundEngine';
import type {
  ArrayBuilderChallenge,
  BalanceScaleChallenge,
  CompareQuantityChallenge,
  DotSubitizeChallenge,
  FractionBarChallenge,
  NumberLineChallenge,
  PlaceValueChallenge,
  ScaffoldLevel,
  TenFrameChallenge,
} from '../../engine/types';

interface BaseProps {
  soundEnabled: boolean;
  scaffoldLevel: ScaffoldLevel;
  locked: boolean;
  onSubmit: (isCorrect: boolean) => void;
}

// =========================================================================
// 1. TEN-FRAME (5, 10, 20)
// =========================================================================
export const TenFrameView: React.FC<BaseProps & { challenge: TenFrameChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSubmit,
}) => {
  const [added, setAdded] = useState<number>(0);

  useEffect(() => {
    setAdded(0);
  }, [challenge.id]);

  const total = challenge.initialCount + added;
  const maxAdd = challenge.frameSize - challenge.initialCount;

  const handleCellTap = (slotIndex: number) => {
    if (locked || slotIndex < challenge.initialCount) return;
    const desiredAdded = slotIndex + 1 - challenge.initialCount;
    const nextAdded = desiredAdded === added ? added - 1 : desiredAdded;
    setAdded(Math.max(0, Math.min(maxAdd, nextAdded)));
    playPop(soundEnabled, slotIndex);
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
            {(isInitial || isAdded) && <span className="star-token">★</span>}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="manipulative-stack">
      {challenge.equationHint && (
        <div className="equation-pill">{challenge.equationHint}</div>
      )}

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

      <div className="control-row">
        <div className="count-pill">{total}</div>
        <button
          type="button"
          className="btn-check"
          disabled={locked || total <= challenge.initialCount}
          onClick={() => onSubmit(total === challenge.targetTotal)}
          aria-label="Tarkista"
        >
          <Check size={28} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// 2. DOT SUBITIZING
// =========================================================================
export const DotSubitizeView: React.FC<BaseProps & { challenge: DotSubitizeChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSubmit,
}) => {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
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

  return (
    <div className="manipulative-stack">
      <div className="dot-card">
        {!hidden ? (
          challenge.dots.map((d, idx) => (
            <div
              key={idx}
              className="subitize-dot"
              style={{ left: `${d.x}%`, top: `${d.y}%` }}
            >
              ★
            </div>
          ))
        ) : (
          <button type="button" className="peek-btn" onClick={peekAgain}>
            <Eye size={24} />
          </button>
        )}
      </div>

      <div className="choice-grid cols-4">
        {challenge.choices.map((num) => (
          <button
            key={num}
            type="button"
            disabled={locked}
            className="choice-tile big-number"
            onClick={() => {
              playTap(soundEnabled);
              onSubmit(num === challenge.answer);
            }}
          >
            {num}
          </button>
        ))}
      </div>
    </div>
  );
};

// =========================================================================
// 3. COMPARE (<, =, >)
// =========================================================================
export const CompareView: React.FC<BaseProps & { challenge: CompareQuantityChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSubmit,
}) => {
  const renderSide = (count: number, visual: 'dots' | 'number' | 'fraction') => (
    <div className="compare-box">
      {visual === 'dots' ? (
        <div className="compare-dots">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className="compare-star">
              ★
            </span>
          ))}
        </div>
      ) : (
        <div className="compare-big-num">{count}</div>
      )}
    </div>
  );

  return (
    <div className="manipulative-stack">
      <div className="compare-stage">
        {renderSide(challenge.leftCount, challenge.leftVisual)}
        <div className="compare-slot">?</div>
        {renderSide(challenge.rightCount, challenge.rightVisual)}
      </div>

      <div className="choice-grid cols-3">
        {(['<', '=', '>'] as const).map((sym) => (
          <button
            key={sym}
            type="button"
            disabled={locked}
            className="choice-tile big-number"
            onClick={() => {
              playTap(soundEnabled);
              onSubmit(sym === challenge.answer);
            }}
          >
            {sym}
          </button>
        ))}
      </div>
    </div>
  );
};

// =========================================================================
// 4. NUMBER LINE
// =========================================================================
export const NumberLineView: React.FC<BaseProps & { challenge: NumberLineChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSubmit,
}) => {
  const [selected, setSelected] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelected(null);
    // Center the number line around challenge.start on compact iPhone screens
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
                disabled={locked}
                onClick={() => {
                  setSelected(val);
                  playPop(soundEnabled, val + 10);
                }}
                className={`nl-tick ${isStart ? 'is-start' : ''} ${isSelected ? 'is-selected' : ''} ${
                  isZero ? 'is-zero' : ''
                } ${isLandmark ? 'is-landmark' : ''} ${inPath ? 'in-path' : ''}`}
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

      <button
        type="button"
        className="btn-check"
        disabled={locked || selected === null}
        onClick={() => onSubmit(selected === challenge.answer)}
        aria-label="Tarkista"
      >
        <Check size={28} strokeWidth={3} />
      </button>
    </div>
  );
};

// =========================================================================
// 5. PLACE VALUE (Tens & Ones)
// =========================================================================
export const PlaceValueView: React.FC<BaseProps & { challenge: PlaceValueChallenge }> = ({
  challenge,
  soundEnabled,
  scaffoldLevel,
  locked,
  onSubmit,
}) => {
  const [tens, setTens] = useState(challenge.initialTens ?? 0);
  const [ones, setOnes] = useState(challenge.initialOnes ?? 0);

  useEffect(() => {
    setTens(challenge.initialTens ?? 0);
    setOnes(challenge.initialOnes ?? 0);
  }, [challenge.id, challenge.initialTens, challenge.initialOnes]);

  const currentTotal = tens * 10 + ones;

  return (
    <div className="manipulative-stack">
      <div className="pv-board">
        <div className="pv-column">
          <div className="pv-header">10</div>
          <div className="pv-rods">
            {Array.from({ length: tens }, (_, idx) => (
              <div key={idx} className="ten-rod">
                {Array.from({ length: 10 }, (__, seg) => (
                  <span key={seg} className="rod-seg" />
                ))}
              </div>
            ))}
          </div>
          <div className="pv-steppers">
            <button
              type="button"
              className="btn-ghost icon-only"
              disabled={locked || tens === 0}
              onClick={() => {
                playTap(soundEnabled);
                setTens((t) => Math.max(0, t - 1));
              }}
            >
              <Minus size={20} />
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={locked || tens >= 9}
              onClick={() => {
                playPop(soundEnabled, tens + 2);
                setTens((t) => Math.min(9, t + 1));
              }}
            >
              <Plus size={18} /> 10
            </button>
          </div>
        </div>

        <div className="pv-column">
          <div className="pv-header">1</div>
          <div className="pv-cubes">
            {Array.from({ length: ones }, (_, idx) => (
              <div key={idx} className="one-cube" />
            ))}
          </div>
          <div className="pv-steppers">
            <button
              type="button"
              className="btn-ghost icon-only"
              disabled={locked || ones === 0}
              onClick={() => {
                playTap(soundEnabled);
                setOnes((o) => Math.max(0, o - 1));
              }}
            >
              <Minus size={20} />
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={locked || ones >= 15}
              onClick={() => {
                playPop(soundEnabled, ones);
                setOnes((o) => Math.min(15, o + 1));
              }}
            >
              <Plus size={18} /> 1
            </button>
          </div>
        </div>
      </div>

      <div className="control-row">
        {scaffoldLevel >= 1 && <div className="count-pill">{currentTotal}</div>}
        <button
          type="button"
          className="btn-check"
          disabled={locked}
          onClick={() => onSubmit(currentTotal === challenge.targetNumber)}
          aria-label="Tarkista"
        >
          <Check size={28} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// 6. ARRAY BUILDER
// =========================================================================
export const ArrayBuilderView: React.FC<BaseProps & { challenge: ArrayBuilderChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSubmit,
}) => {
  const gridSize = 5;
  const [selRows, setSelRows] = useState(0);
  const [selCols, setSelCols] = useState(0);

  useEffect(() => {
    setSelRows(0);
    setSelCols(0);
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
          {(challenge.choices ?? []).map((n) => (
            <button
              key={n}
              type="button"
              disabled={locked}
              className="choice-tile big-number"
              onClick={() => {
                playTap(soundEnabled);
                onSubmit(n === challenge.answer);
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="manipulative-stack">
      <div className="array-builder-grid">
        {Array.from({ length: gridSize }, (_, r) =>
          Array.from({ length: gridSize }, (__, c) => {
            const active = r < selRows && c < selCols;
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={locked}
                className={`array-star-cell ${active ? 'active' : ''}`}
                onClick={() => {
                  setSelRows(r + 1);
                  setSelCols(c + 1);
                  playPop(soundEnabled, r + c);
                }}
              >
                {active ? '★' : '·'}
              </button>
            );
          })
        )}
      </div>

      <div className="control-row">
        <div className="count-pill">
          {selRows} × {selCols}
        </div>
        <button
          type="button"
          className="btn-check"
          disabled={locked || selRows === 0}
          onClick={() => {
            const exact = selRows === challenge.rows && selCols === challenge.cols;
            const commutative = selRows === challenge.cols && selCols === challenge.rows;
            onSubmit(exact || commutative);
          }}
          aria-label="Tarkista"
        >
          <Check size={28} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// 7. FRACTION BAR
// =========================================================================
export const FractionBarView: React.FC<BaseProps & { challenge: FractionBarChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSubmit,
}) => {
  const [shaded, setShaded] = useState<number>(0);

  useEffect(() => {
    setShaded(0);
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
                const next = i + 1 === shaded ? i : i + 1;
                setShaded(next);
                playPop(soundEnabled, i);
              }}
              aria-label={`Pala ${i + 1}`}
            />
          );
        })}
      </div>

      <div className="control-row">
        <div className="count-pill">
          {shaded}/{challenge.denominator}
        </div>
        <button
          type="button"
          className="btn-check"
          disabled={locked}
          onClick={() => onSubmit(shaded === challenge.targetNumerator)}
          aria-label="Tarkista"
        >
          <Check size={28} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// 8. BALANCE SCALE (DragonBox Algebra)
// =========================================================================
export const BalanceScaleView: React.FC<BaseProps & { challenge: BalanceScaleChallenge }> = ({
  challenge,
  soundEnabled,
  locked,
  onSubmit,
}) => {
  const [curCoef, setCurCoef] = useState(challenge.coef);
  const [curLeftConst, setCurLeftConst] = useState(challenge.leftConst);
  const [curRightConst, setCurRightConst] = useState(challenge.rightConst);

  useEffect(() => {
    setCurCoef(challenge.coef);
    setCurLeftConst(challenge.leftConst);
    setCurRightConst(challenge.rightConst);
  }, [challenge.id, challenge.coef, challenge.leftConst, challenge.rightConst]);

  const canPeel = curLeftConst > 0 && curRightConst > 0;
  const canSplit = curLeftConst === 0 && curCoef > 1 && curRightConst % curCoef === 0;
  const eqLeft =
    curCoef === 1
      ? curLeftConst > 0
        ? `x + ${curLeftConst}`
        : 'x'
      : curLeftConst > 0
        ? `${curCoef}x + ${curLeftConst}`
        : `${curCoef}x`;

  return (
    <div className="manipulative-stack">
      <div className="equation-pill">
        <span className="violet-text">{eqLeft}</span> ={' '}
        <span className="gold-text">{curRightConst}</span>
      </div>

      <div className="scale-arena">
        <div className="scale-beam">
          <div className="scale-pan">
            <div className="pan-items">
              {Array.from({ length: curCoef }, (_, i) => (
                <span key={`x-${i}`} className="mystery-box">
                  x
                </span>
              ))}
              {Array.from({ length: Math.min(curLeftConst, 12) }, (_, i) => (
                <span key={`l-${i}`} className="unit-gem">
                  ◆
                </span>
              ))}
            </div>
            <div className="pan-plate" />
          </div>

          <div className="scale-eq">=</div>

          <div className="scale-pan">
            <div className="pan-items">
              {curRightConst <= 15 ? (
                Array.from({ length: curRightConst }, (_, i) => (
                  <span key={`r-${i}`} className="unit-gem">
                    ◆
                  </span>
                ))
              ) : (
                <span className="gem-big-pill">◆ × {curRightConst}</span>
              )}
            </div>
            <div className="pan-plate" />
          </div>
        </div>
        <div className="scale-fulcrum">▲</div>
      </div>

      <div className="scale-actions">
        <button
          type="button"
          className="btn-secondary"
          disabled={locked || !canPeel}
          onClick={() => {
            playPop(soundEnabled, 3);
            setCurLeftConst((v) => v - 1);
            setCurRightConst((v) => v - 1);
          }}
        >
          − 1 ◆
        </button>

        {challenge.coef > 1 && (
          <button
            type="button"
            className="btn-secondary"
            disabled={locked || !canSplit}
            onClick={() => {
              playPop(soundEnabled, 6);
              setCurRightConst((v) => v / curCoef);
              setCurCoef(1);
            }}
          >
            ÷ {curCoef}
          </button>
        )}

        {(curLeftConst !== challenge.leftConst || curCoef !== challenge.coef) && (
          <button
            type="button"
            className="btn-ghost icon-only"
            disabled={locked}
            onClick={() => {
              playTap(soundEnabled);
              setCurCoef(challenge.coef);
              setCurLeftConst(challenge.leftConst);
              setCurRightConst(challenge.rightConst);
            }}
            aria-label="Alusta"
          >
            <RotateCcw size={18} />
          </button>
        )}
      </div>

      <div className="choice-grid cols-4">
        {challenge.choices.map((n) => (
          <button
            key={n}
            type="button"
            disabled={locked}
            className="choice-tile big-number"
            onClick={() => {
              playTap(soundEnabled);
              onSubmit(n === challenge.answer);
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
};
