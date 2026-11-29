import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { playGentleNudge, playSuccess, playTap, unlockAudio } from '../audio/soundEngine';

export interface ParentGateModalProps {
  requireMathLock: boolean;
  soundEnabled: boolean;
  onUnlock: () => void;
  onClose: () => void;
}

interface MathChallenge {
  prompt: string;
  answer: number;
}

const HOLD_DURATION_MS = 1200;

function generateAdultMathChallenge(): MathChallenge {
  const roll = Math.floor(Math.random() * 3);
  if (roll === 0) {
    // e.g. "Paljonko on 7 × 8 + 13?"
    const a = 6 + Math.floor(Math.random() * 4); // 6..9
    const b = 6 + Math.floor(Math.random() * 4); // 6..9
    const c = 11 + Math.floor(Math.random() * 14); // 11..24
    return {
      prompt: `Paljonko on ${a} × ${b} + ${c}?`,
      answer: a * b + c,
    };
  }
  if (roll === 1) {
    // Borrowing subtraction, e.g. "Paljonko on 42 − 15?"
    const tensA = 4 + Math.floor(Math.random() * 5); // 4..8
    const onesA = 1 + Math.floor(Math.random() * 5); // 1..5
    const tensB = 1 + Math.floor(Math.random() * (tensA - 2)); // ensures positive 2-digit diff
    const onesB = onesA + 2 + Math.floor(Math.random() * (8 - onesA)); // > onesA -> borrow
    const a = tensA * 10 + onesA;
    const b = tensB * 10 + Math.min(9, onesB);
    return {
      prompt: `Paljonko on ${a} − ${b}?`,
      answer: a - b,
    };
  }
  // e.g. "Paljonko on 8 × 7 − 19?"
  const a = 7 + Math.floor(Math.random() * 3); // 7..9
  const b = 6 + Math.floor(Math.random() * 4); // 6..9
  const c = 12 + Math.floor(Math.random() * 14); // 12..25
  return {
    prompt: `Paljonko on ${a} × ${b} − ${c}?`,
    answer: a * b - c,
  };
}

export const ParentGateModal: React.FC<ParentGateModalProps> = ({
  requireMathLock,
  soundEnabled,
  onUnlock,
  onClose,
}) => {
  // Mode A: 1.2s press-and-hold state
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const unlockedRef = useRef(false);

  // Mode B: Adult Finnish math prompt state
  const [mathChallenge, setMathChallenge] = useState<MathChallenge>(() =>
    generateAdultMathChallenge()
  );
  const [typed, setTyped] = useState('');
  const [shakeError, setShakeError] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stopHold = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startTimeRef.current = null;
    setIsHolding(false);
    setHoldProgress(0);
  }, []);

  const triggerUnlock = useCallback(() => {
    if (unlockedRef.current) return;
    unlockedRef.current = true;
    stopHold();
    playSuccess(soundEnabled);
    onUnlock();
  }, [onUnlock, soundEnabled, stopHold]);

  const startHold = useCallback(() => {
    if (unlockedRef.current) return;
    unlockAudio();
    setIsHolding(true);
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      if (startTimeRef.current === null || unlockedRef.current) return;
      const pct = Math.min(1, (now - startTimeRef.current) / HOLD_DURATION_MS);
      setHoldProgress(pct);
      if (pct >= 1) {
        triggerUnlock();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [triggerUnlock]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const submitMath = useCallback(() => {
    if (!typed) return;
    unlockAudio();
    const numeric = Number.parseInt(typed, 10);
    if (numeric === mathChallenge.answer) {
      triggerUnlock();
      return;
    }
    playGentleNudge(soundEnabled);
    setShakeError(true);
    setErrorMsg('Ei aivan — kokeile uudelleen.');
    setTyped('');
    setMathChallenge(generateAdultMathChallenge());
    window.setTimeout(() => setShakeError(false), 380);
  }, [mathChallenge.answer, soundEnabled, triggerUnlock, typed]);

  const appendDigit = useCallback(
    (d: string) => {
      unlockAudio();
      playTap(soundEnabled);
      setErrorMsg(null);
      setTyped((prev) => (prev.length >= 3 ? prev : prev + d));
    },
    [soundEnabled]
  );

  const backspaceDigit = useCallback(() => {
    unlockAudio();
    playTap(soundEnabled);
    setErrorMsg(null);
    setTyped((prev) => prev.slice(0, -1));
  }, [soundEnabled]);

  // Keyboard support: Escape to close, digits/Backspace/Enter for math mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (!requireMathLock) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspaceDigit();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitMath();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, backspaceDigit, onClose, requireMathLock, submitMath]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`parent-gate-card ${shakeError ? 'is-shake' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Aikuisten portti"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="parent-gate-header">
          <div className="parent-gate-title">
            {requireMathLock ? (
              <Lock size={20} className="cyan-text" />
            ) : (
              <ShieldCheck size={20} className="cyan-text" />
            )}
            <h2>Aikuisten alue</h2>
          </div>
          <button
            type="button"
            className="btn-ghost icon-only"
            aria-label="Sulje"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {!requireMathLock ? (
          <div className="parent-gate-hold-body">
            <p className="parent-gate-sub">
              Avaa taitokartta, FIRe-muistijäljet ja pelaaja-asetukset pitämällä painiketta pohjassa.
            </p>

            <button
              type="button"
              className={`gate-hold-btn ${isHolding ? 'is-holding' : ''}`}
              onPointerDown={startHold}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault();
                  startHold();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  stopHold();
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              <span
                className="gate-hold-fill"
                style={{ transform: `scaleX(${holdProgress})` }}
                aria-hidden="true"
              />
              <span className="gate-hold-ring-wrap" aria-hidden="true">
                <svg className="gate-hold-ring" viewBox="0 0 40 40">
                  <circle cx="20" cy="20" r="16" className="gate-ring-bg" />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    className="gate-ring-fg"
                    strokeDasharray={100.53}
                    strokeDashoffset={100.53 * (1 - holdProgress)}
                  />
                </svg>
              </span>
              <span className="gate-hold-label">Pidä pohjassa 1 s → Aikuisten alue</span>
            </button>
          </div>
        ) : (
          <div className="parent-gate-math-body">
            <p className="parent-gate-sub">Ratkaise lasku avataksesi aikuisten näkymän.</p>

            <div className="gate-math-prompt" aria-live="polite">
              {mathChallenge.prompt}
            </div>

            <div className="gate-answer-display" aria-label="Vastaus">
              {typed || '—'}
            </div>

            {errorMsg && <p className="gate-error-note">{errorMsg}</p>}

            <div className="gate-keypad" role="group" aria-label="Numeronäppäimistö">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  className="gate-key"
                  onClick={() => appendDigit(d)}
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                className="gate-key is-action"
                aria-label="Poista numero"
                onClick={backspaceDigit}
                disabled={typed.length === 0}
              >
                <Delete size={20} />
              </button>
              <button
                type="button"
                className="gate-key"
                onClick={() => appendDigit('0')}
              >
                0
              </button>
              <button
                type="button"
                className="gate-key is-submit"
                aria-label="Vahvista"
                onClick={submitMath}
                disabled={typed.length === 0}
              >
                <Check size={22} strokeWidth={3} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
