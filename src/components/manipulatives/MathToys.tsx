import React, { useEffect, useRef, useState } from 'react';
import {
  playGentleNudge,
  playHop,
  playPop,
  playSparkle,
  playWoodTap,
} from '../../audio/soundEngine';
import type {
  DivisionDealerChallenge,
  ScaffoldLevel,
  SkipJumpChallenge,
} from '../../engine/types';
import type { SolveMeta } from './MathManipulatives';
import {
  ANIMALS,
  type AnimalId,
  AnimalSprite,
  BerryToken,
  pickAnimalSquadWithLead,
} from '../animals/AnimalCast';

interface MathToyBaseProps {
  soundEnabled: boolean;
  scaffoldLevel?: ScaffoldLevel;
  voiceEnabled?: boolean;
  locked: boolean;
  companionAnimal?: AnimalId;
  onSolve: (meta: SolveMeta) => void;
}

// =========================================================================
// 1. TÄHTIEN JAKAJA (Division Dealer — Tactile Fair-Sharing Toy!)
// =========================================================================
export const DivisionDealerView: React.FC<
  MathToyBaseProps & { challenge: DivisionDealerChallenge }
> = ({ challenge, companionAnimal = 'fox', soundEnabled, locked, onSolve }) => {
  const [counts, setCounts] = useState<number[]>(() =>
    Array.from({ length: challenge.divisor }, () => 0)
  );
  const [mistakes, setMistakes] = useState(0);
  const [solved, setSolved] = useState(false);
  const [unevenNudge, setUnevenNudge] = useState(false);
  const [pulseBasket, setPulseBasket] = useState<number | null>(null);
  const [pulseAll, setPulseAll] = useState(false);

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    setCounts(Array.from({ length: challenge.divisor }, () => 0));
    setMistakes(0);
    setSolved(false);
    setUnevenNudge(false);
    setPulseBasket(null);
    setPulseAll(false);
    return clearTimers;
  }, [challenge.id, challenge.divisor]);

  const dealt = counts.reduce((acc, c) => acc + c, 0);
  const remaining = Math.max(0, challenge.dividend - dealt);
  const minCount = Math.min(...counts);
  const maxCount = Math.max(...counts);
  const isUnevenEmpty = remaining === 0 && !solved && minCount !== maxCount;
  const canDealRound = !locked && !solved && remaining >= challenge.divisor;

  const evaluateCounts = (nextCounts: number[], currentMistakes: number) => {
    const nextDealt = nextCounts.reduce((acc, c) => acc + c, 0);
    const nextRemaining = Math.max(0, challenge.dividend - nextDealt);

    if (nextRemaining === 0) {
      const isFair = nextCounts.every((c) => c === challenge.quotient);
      if (isFair) {
        setSolved(true);
        setUnevenNudge(false);
        playSparkle(soundEnabled);
        const t = window.setTimeout(() => {
          onSolve({ mistakes: currentMistakes });
        }, 720);
        timersRef.current.push(t);
      } else {
        setUnevenNudge(true);
        playGentleNudge(soundEnabled);
        setMistakes((m) => m + 1);
      }
    } else {
      setUnevenNudge(false);
    }
  };

  const handleBasketTap = (idx: number) => {
    if (locked || solved) return;

    if (remaining > 0) {
      const nextCounts = counts.map((c, i) => (i === idx ? c + 1 : c));
      setCounts(nextCounts);
      playWoodTap(soundEnabled, nextCounts[idx]);
      setPulseBasket(idx);
      const t = window.setTimeout(() => setPulseBasket(null), 220);
      timersRef.current.push(t);
      evaluateCounts(nextCounts, mistakes);
      return;
    }

    // Pool is empty and baskets are uneven: let child tap a basket to return 1 star to the pool!
    if (counts[idx] > 0) {
      const nextCounts = counts.map((c, i) => (i === idx ? c - 1 : c));
      setCounts(nextCounts);
      setUnevenNudge(false);
      playWoodTap(soundEnabled, 0);
      setPulseBasket(idx);
      const t = window.setTimeout(() => setPulseBasket(null), 220);
      timersRef.current.push(t);
    }
  };

  const handleDealRound = () => {
    if (!canDealRound) return;
    const nextCounts = counts.map((c) => c + 1);
    const roundNum = Math.max(...nextCounts);
    setCounts(nextCounts);
    playPop(soundEnabled, roundNum);
    setPulseAll(true);
    const t = window.setTimeout(() => setPulseAll(false), 240);
    timersRef.current.push(t);
    evaluateCounts(nextCounts, mistakes);
  };

  const animalSquad = pickAnimalSquadWithLead(
    companionAnimal,
    challenge.id,
    challenge.divisor
  );

  return (
    <div className="manipulative-stack dealer-stage">
      {/* Division Equation Pill */}
      <div className={`equation-pill dealer-equation ${solved ? 'is-win-pop' : ''}`}>
        {challenge.dividend} ÷ {challenge.divisor} ={' '}
        <span className="gold-text">{solved ? challenge.quotient : '?'}</span>
      </div>

      {/* Woodland Berry Patch */}
      <div
        className={`dealer-pool ${remaining === 0 ? 'is-empty' : ''} ${
          unevenNudge ? 'is-uneven' : ''
        } ${solved ? 'is-solved' : ''}`}
      >
        {solved ? (
          <div className="dealer-celebration">
            <BerryToken size={24} /> {challenge.dividend} ÷ {challenge.divisor} ={' '}
            {challenge.quotient} <BerryToken size={24} />
          </div>
        ) : isUnevenEmpty || unevenNudge ? (
          <div className="dealer-nudge" role="status">
            Ei vielä tasan!
          </div>
        ) : (
          <>
            <div className="dealer-pool-header">
              <span className="dealer-pool-count">
                <BerryToken size={20} /> {remaining}
              </span>
            </div>
            <div className="dealer-star-pool" aria-label={`${remaining} marjaa jäljellä`}>
              {Array.from({ length: remaining }, (_, i) => (
                <BerryToken key={i} size={28} className="dealer-pool-berry" />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Joyful 1-Round Deal Button */}
      <button
        type="button"
        disabled={!canDealRound}
        className={`dealer-round-btn ${canDealRound ? 'is-ready' : ''}`}
        onClick={handleDealRound}
      >
        <BerryToken size={22} /> Jaa 1 jokaiselle
      </button>

      {/* Hungry Forest Friends */}
      <div
        className={`dealer-baskets cols-${Math.min(5, challenge.divisor)}`}
        role="group"
        aria-label="Ystävät"
      >
        {counts.map((count, idx) => {
          const isPulsing = pulseAll || pulseBasket === idx;
          const isOverfull = isUnevenEmpty && count > minCount;
          const animalId = animalSquad[idx] ?? 'fox';
          return (
            <button
              key={idx}
              type="button"
              disabled={locked || solved || (remaining === 0 && count === 0)}
              aria-label={`${ANIMALS[animalId].name}: ${count} marjaa`}
              onClick={() => handleBasketTap(idx)}
              className={`dealer-basket storybook-dealer-basket ${isPulsing ? 'is-pulse' : ''} ${
                solved ? 'is-win' : ''
              } ${isOverfull ? 'is-overfull' : ''}`}
            >
              <div className="dealer-basket-head">
                <AnimalSprite
                  id={animalId}
                  size={62}
                  mood={solved || isPulsing ? 'happy' : 'idle'}
                  showHearts={solved}
                />
                <span className="dealer-basket-count">{count}</span>
              </div>
              <div className="dealer-basket-stars">
                {Array.from({ length: count }, (_, sIdx) => (
                  <BerryToken key={sIdx} size={24} className="dealer-mini-berry" />
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// =========================================================================
// 2. SAMMAKON HYPPYPOLKU (Skip-Count Stepping-Stone Trail!)
// =========================================================================
export const SkipJumpView: React.FC<
  MathToyBaseProps & { challenge: SkipJumpChallenge }
> = ({ challenge, soundEnabled, locked, onSolve }) => {
  const [wrongNums, setWrongNums] = useState<Set<number>>(() => new Set());
  const [landed, setLanded] = useState(false);
  const [melodyLitIdx, setMelodyLitIdx] = useState(-1);

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    setWrongNums(new Set());
    setLanded(false);
    setMelodyLitIdx(-1);
    return clearTimers;
  }, [challenge.id]);

  const startFrogIdx = Math.max(0, challenge.missingIndex - 1);

  const handleChoiceTap = (num: number) => {
    if (locked || landed || wrongNums.has(num)) return;

    if (num === challenge.answer) {
      setLanded(true);
      playHop(soundEnabled, challenge.missingIndex);

      // Cascade-light the full skip-count trail as a cheerful melody!
      challenge.sequence.forEach((_, idx) => {
        const t = window.setTimeout(() => {
          setMelodyLitIdx(idx);
          if (idx !== challenge.missingIndex) {
            playPop(soundEnabled, idx + 1);
          }
        }, 120 + idx * 105);
        timersRef.current.push(t);
      });

      const solveTimer = window.setTimeout(() => {
        onSolve({ mistakes: wrongNums.size });
      }, 760);
      timersRef.current.push(solveTimer);
    } else {
      playGentleNudge(soundEnabled);
      setWrongNums((prev) => new Set(prev).add(num));
    }
  };

  return (
    <div className="manipulative-stack skip-jump-stage">
      {/* Jump-Step Badge */}
      <div className="skip-step-badge">
        <AnimalSprite id="frog" size={38} mood={landed ? 'happy' : 'idle'} />
        <span className="skip-step-text">+{challenge.step}</span>
      </div>

      {/* 5-Stone Stepping-Stone Trail */}
      <div className="skip-trail" role="list" aria-label="Hyppypolku">
        {challenge.sequence.map((val, idx) => {
          const isMissing = idx === challenge.missingIndex;
          const isPast = idx < challenge.missingIndex;
          const isMelodyLit = landed && idx <= melodyLitIdx;
          const showFrogHere =
            (!landed && idx === startFrogIdx) || (landed && idx === challenge.missingIndex);

          return (
            <React.Fragment key={idx}>
              <div
                role="listitem"
                className={`skip-stone ${isMissing && !landed ? 'is-missing' : ''} ${
                  isMissing && landed ? 'is-filled' : ''
                } ${isPast ? 'is-past' : ''} ${isMelodyLit ? 'is-melody-lit' : ''}`}
              >
                {showFrogHere && (
                  <span
                    className={`skip-avatar is-illustrated ${landed ? 'is-landed' : ''}`}
                    aria-hidden="true"
                  >
                    <AnimalSprite
                      id="frog"
                      size={52}
                      mood={landed ? 'happy' : 'idle'}
                      showHearts={landed}
                    />
                  </span>
                )}
                <span className="skip-stone-num">
                  {isMissing && !landed ? '?' : val}
                </span>
              </div>

              {idx < challenge.sequence.length - 1 && (
                <div
                  className={`skip-arc ${
                    idx === challenge.missingIndex - 1 ? 'is-target-arc' : ''
                  } ${landed ? 'is-lit' : ''}`}
                  aria-hidden="true"
                >
                  <span className="skip-arc-label">+{challenge.step}</span>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* 4 Big Tactile Number Stones */}
      <div className="choice-grid cols-4 skip-choices">
        {challenge.choices.map((num) => {
          const isWrong = wrongNums.has(num);
          const isWin = landed && num === challenge.answer;
          return (
            <button
              key={num}
              type="button"
              disabled={locked || landed || isWrong}
              className={`choice-tile big-number skip-choice-stone ${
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
