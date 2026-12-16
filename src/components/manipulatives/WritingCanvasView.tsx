import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Volume2 } from 'lucide-react';
import { playPop, playSparkle, playTap, speakText } from '../../audio/soundEngine';
import type { ScaffoldLevel, WritingChallenge } from '../../engine/types';
import {
  evaluateGlyphDrawing,
  GLYPH_TEMPLATES,
  type Point,
  type Stroke,
} from './glyphTemplates';

interface WritingCanvasProps {
  challenge: WritingChallenge;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  scaffoldLevel: ScaffoldLevel;
  locked: boolean;
  onComplete: (mistakes: number) => void;
}

const SIZE = 280;

function toSvgPath(stroke: Stroke): string {
  if (stroke.length === 0) return '';
  return stroke
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(p.x / 100) * SIZE} ${(p.y / 100) * SIZE}`)
    .join(' ');
}

function interpolateTemplatePoint(strokes: Stroke[], progress01: number): Point | null {
  if (strokes.length === 0) return null;
  const flatSegments: Array<{ a: Point; b: Point; len: number }> = [];
  let total = 0;
  for (const st of strokes) {
    for (let i = 1; i < st.length; i++) {
      const len = Math.hypot(st[i].x - st[i - 1].x, st[i].y - st[i - 1].y);
      flatSegments.push({ a: st[i - 1], b: st[i], len });
      total += len;
    }
  }
  if (total === 0) return strokes[0][0] ?? null;
  let target = progress01 * total;
  for (const seg of flatSegments) {
    if (target <= seg.len) {
      const t = seg.len > 0 ? target / seg.len : 0;
      return { x: seg.a.x + (seg.b.x - seg.a.x) * t, y: seg.a.y + (seg.b.y - seg.a.y) * t };
    }
    target -= seg.len;
  }
  const last = flatSegments[flatSegments.length - 1];
  return last ? last.b : null;
}

function applyCaseMode(text: string, caseMode?: 'upper' | 'lower'): string {
  if (caseMode === 'lower') return text.toLowerCase();
  if (caseMode === 'upper') return text.toUpperCase();
  return text;
}

export const WritingCanvasView: React.FC<WritingCanvasProps> = ({
  challenge,
  soundEnabled,
  voiceEnabled,
  scaffoldLevel,
  locked,
  onComplete,
}) => {
  const [charIndex, setCharIndex] = useState(0);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<Stroke | null>(null);
  const [status, setStatus] = useState<'drawing' | 'messy' | 'letter-passed' | 'passed'>('drawing');
  const [cometPt, setCometPt] = useState<Point | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const evalTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const mistakesRef = useRef(0);
  const completedRef = useRef(false);

  const wordChars = useMemo(() => {
    if (!challenge.targetWord) return null;
    return Array.from(applyCaseMode(challenge.targetWord, challenge.caseMode));
  }, [challenge.targetWord, challenge.caseMode]);

  const isMultiWord = Boolean(wordChars && wordChars.length > 1);
  const safeCharIndex = wordChars
    ? Math.min(charIndex, Math.max(0, wordChars.length - 1))
    : 0;

  const glyph = wordChars
    ? wordChars[safeCharIndex]
    : applyCaseMode(challenge.targetGlyph, challenge.caseMode);

  const template = GLYPH_TEMPLATES[glyph] ?? GLYPH_TEMPLATES[glyph.toUpperCase()] ?? [];
  const isLowercaseGlyph = glyph !== glyph.toUpperCase();
  const isFreehand = scaffoldLevel === 0;
  const isTransitioning = status === 'passed' || status === 'letter-passed';

  const nextStroke =
    scaffoldLevel >= 1 &&
    !activeStroke &&
    !isTransitioning &&
    strokes.length > 0 &&
    strokes.length < template.length
      ? template[strokes.length]
      : null;
  const nextStrokeStart = nextStroke?.[0] ?? null;

  const clearTimers = () => {
    if (evalTimerRef.current) window.clearTimeout(evalTimerRef.current);
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
    evalTimerRef.current = null;
    clearTimerRef.current = null;
    advanceTimerRef.current = null;
    fallbackTimerRef.current = null;
  };

  // Animated stardust comet shows proper stroke direction before drawing AND for next strokes!
  useEffect(() => {
    if (
      scaffoldLevel < 1 ||
      activeStroke ||
      isTransitioning ||
      template.length === 0 ||
      strokes.length >= template.length
    ) {
      setCometPt(null);
      return;
    }

    const activeTemplate =
      strokes.length === 0 ? template : [template[strokes.length]];
    let strokeLen = 0;
    for (const st of activeTemplate) {
      for (let i = 1; i < st.length; i++) {
        strokeLen += Math.hypot(st[i].x - st[i - 1].x, st[i].y - st[i - 1].y);
      }
    }
    // For tiny dot strokes (e.g. Ä / Ö / ä / ö / i / j dots), the glowing next-stroke start dot is clearer
    if (strokes.length > 0 && strokeLen <= 8) {
      setCometPt(null);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const duration = strokes.length === 0 ? 1750 : 1100;
    const pause = strokes.length === 0 ? 550 : 450;
    const tick = (now: number) => {
      const p = ((now - start) % (duration + pause)) / duration;
      if (p <= 1) {
        setCometPt(interpolateTemplatePoint(activeTemplate, p));
      } else {
        setCometPt(activeTemplate[0]?.[0] ?? null);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [challenge.id, safeCharIndex, glyph, scaffoldLevel, strokes.length, activeStroke, isTransitioning]);

  useEffect(() => {
    clearTimers();
    completedRef.current = false;
    mistakesRef.current = 0;
    setCharIndex(0);
    setStrokes([]);
    setActiveStroke(null);
    setStatus('drawing');
    return clearTimers;
  }, [challenge.id]);

  const getNormPoint = (e: React.PointerEvent<SVGSVGElement>): Point => {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (locked || isTransitioning) return;
    if (evalTimerRef.current) window.clearTimeout(evalTimerRef.current);
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormPoint(e);
    setStatus('drawing');
    setActiveStroke([pt]);
    playPop(soundEnabled, strokes.length);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeStroke || locked || isTransitioning) return;
    const pt = getNormPoint(e);
    const last = activeStroke[activeStroke.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.6) {
      setActiveStroke((prev) => (prev ? [...prev, pt] : [pt]));
    }
  };

  const handlePointerUp = () => {
    if (!activeStroke || locked || isTransitioning) return;
    const nextStrokes = [...strokes, activeStroke];
    setStrokes(nextStrokes);
    setActiveStroke(null);

    // Give generous 1150ms breathing room between strokes of multi-stroke letters (A, E, H, K, Ä, Ö, ä, ö, i, j)
    const evalDelayMs = nextStrokes.length < template.length ? 1150 : 480;
    evalTimerRef.current = window.setTimeout(() => {
      const res = evaluateGlyphDrawing(glyph, nextStrokes, isFreehand);
      if (res.passed) {
        if (isMultiWord && wordChars && safeCharIndex < wordChars.length - 1) {
          playSparkle(soundEnabled);
          setStatus('letter-passed');
          advanceTimerRef.current = window.setTimeout(() => {
            setCharIndex((idx) => idx + 1);
            setStrokes([]);
            setActiveStroke(null);
            setStatus('drawing');
          }, 420);
        } else if (!completedRef.current) {
          completedRef.current = true;
          setStatus('passed');
          if (isMultiWord && challenge.targetWord) {
            playSparkle(soundEnabled);
            const spokenWord = (challenge.contextWord ?? challenge.targetWord).toLowerCase();
            let finished = false;
            const finishWord = () => {
              if (finished) return;
              finished = true;
              clearTimers();
              onComplete(mistakesRef.current);
            };
            fallbackTimerRef.current = window.setTimeout(finishWord, 1200);
            speakText(spokenWord, voiceEnabled, 0.86, finishWord);
          } else {
            onComplete(mistakesRef.current);
          }
        }
      } else if (res.tooMessy) {
        setStatus('messy');
        mistakesRef.current += 1;
        clearTimerRef.current = window.setTimeout(() => {
          setStrokes([]);
          setStatus('drawing');
        }, 620);
      }
    }, evalDelayMs);
  };

  const penTip =
    activeStroke && activeStroke.length > 0
      ? activeStroke[activeStroke.length - 1]
      : null;

  const passedSparkles = useMemo(() => {
    if (!isTransitioning || strokes.length === 0) return [];
    const pts: Point[] = [];
    for (const st of strokes) {
      if (st.length === 0) continue;
      pts.push(st[0]);
      if (st.length > 2) pts.push(st[Math.floor(st.length / 2)]);
      if (st.length > 1) pts.push(st[st.length - 1]);
    }
    return pts.slice(0, 6);
  }, [isTransitioning, strokes]);

  return (
    <div className="manipulative-stack">
      {/* Context badge: emoji + missing-letter word mask (e.g. 🐱 _ISSA) or model glyph */}
      <div className="writing-header-row">
        {(challenge.contextEmoji || challenge.wordMask || isFreehand || isMultiWord) && (
          <button
            type="button"
            className="writing-context-pill"
            onClick={() =>
              speakText(
                challenge.speakAudio ??
                  challenge.contextWord ??
                  challenge.targetWord?.toLowerCase() ??
                  glyph,
                voiceEnabled,
                0.9
              )
            }
          >
            {challenge.contextEmoji && (
              <span className="writing-ctx-emoji">{challenge.contextEmoji}</span>
            )}
            {challenge.wordMask ? (
              <span className="writing-word-mask">
                {challenge.wordMask.split('').map((ch, idx) =>
                  ch === '_' ? (
                    <span
                      key={idx}
                      className={`mask-blank ${status === 'passed' ? 'is-filled' : ''}`}
                    >
                      {status === 'passed' ? glyph : '_'}
                    </span>
                  ) : (
                    <span key={idx}>{ch}</span>
                  )
                )}
              </span>
            ) : (
              !isMultiWord &&
              isFreehand && <span className="writing-model-glyph">{glyph}</span>
            )}
            <Volume2 size={16} className="cyan-text" />
          </button>
        )}
      </div>

      {/* Multi-box Word / Syllable Strip (e.g. [K✓] [A●] [L] [A]) */}
      {isMultiWord && wordChars && (
        <div className="writing-word-strip" aria-live="polite">
          {wordChars.map((ch, idx) => {
            const isDone = idx < safeCharIndex || status === 'passed';
            const isActive = idx === safeCharIndex && status !== 'passed';
            return (
              <div
                key={`${ch}-${idx}`}
                className={`writing-word-box ${isDone ? 'is-done' : ''} ${
                  isActive ? 'is-active' : ''
                }`}
              >
                <span className="writing-word-char">{ch}</span>
                {isDone && (
                  <span className="writing-box-badge is-check" aria-hidden="true">
                    ✓
                  </span>
                )}
                {isActive && (
                  <span className="writing-box-badge is-dot" aria-hidden="true">
                    ●
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Starlight Drawing Slate */}
      <div
        className={`writing-slate ${isTransitioning ? 'is-passed' : ''} ${
          status === 'messy' ? 'is-messy' : ''
        }`}
      >
        <svg
          ref={svgRef}
          className="writing-svg"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {isLowercaseGlyph && (
            <line
              x1={24}
              y1={SIZE * 0.36}
              x2={SIZE - 24}
              y2={SIZE * 0.36}
              className="writing-midline"
            />
          )}
          <line
            x1={24}
            y1={SIZE * 0.88}
            x2={SIZE - 24}
            y2={SIZE * 0.88}
            className="writing-baseline"
          />

          {/* Fading scaffold guide (2 = guide + animated comet, 1 = faint ghost + comet, 0 = BLANK!) */}
          {scaffoldLevel >= 1 &&
            template.map((st, idx) => (
              <path
                key={`tpl-${safeCharIndex}-${idx}`}
                d={toSvgPath(st)}
                className={`writing-guide ${scaffoldLevel === 2 ? 'strong' : 'faint'}`}
              />
            ))}

          {nextStrokeStart && (
            <circle
              cx={(nextStrokeStart.x / 100) * SIZE}
              cy={(nextStrokeStart.y / 100) * SIZE}
              r={10}
              className="writing-start-dot writing-next-dot"
            />
          )}

          {cometPt && (
            <circle
              cx={(cometPt.x / 100) * SIZE}
              cy={(cometPt.y / 100) * SIZE}
              r={11}
              className="writing-comet"
            />
          )}

          {strokes.map((st, idx) => (
            <path
              key={`s-${idx}`}
              d={toSvgPath(st)}
              className={`writing-ink ${isTransitioning ? 'is-sparkle' : ''}`}
            />
          ))}
          {activeStroke && <path d={toSvgPath(activeStroke)} className="writing-ink live" />}

          {/* Luminous animated star-tip orb following the pen while drawing */}
          {penTip && (
            <g
              className="writing-pen-tip"
              transform={`translate(${(penTip.x / 100) * SIZE}, ${(penTip.y / 100) * SIZE})`}
            >
              <circle r={16} className="writing-pen-tip-halo" />
              <circle r={6.5} className="writing-pen-tip-core" />
              <path
                d="M 0 -12 L 2.8 -2.8 L 12 0 L 2.8 2.8 L 0 12 L -2.8 2.8 L -12 0 L -2.8 -2.8 Z"
                className="writing-pen-tip-star"
              />
            </g>
          )}

          {/* Subtle starlight sparkles along passed strokes */}
          {passedSparkles.map((pt, idx) => (
            <g
              key={`sp-${idx}`}
              className="writing-pass-sparkle"
              style={{ animationDelay: `${idx * 75}ms` }}
              transform={`translate(${(pt.x / 100) * SIZE}, ${(pt.y / 100) * SIZE})`}
            >
              <path d="M 0 -9 L 2.2 -2.2 L 9 0 L 2.2 2.2 L 0 9 L -2.2 2.2 L -9 0 L -2.2 -2.2 Z" />
            </g>
          ))}
        </svg>

        {strokes.length > 0 && !isTransitioning && (
          <button
            type="button"
            className="writing-clear-btn"
            onClick={() => {
              playTap(soundEnabled);
              if (evalTimerRef.current) window.clearTimeout(evalTimerRef.current);
              if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
              setStrokes([]);
              setActiveStroke(null);
              setStatus('drawing');
            }}
            aria-label="Tyhjennä"
          >
            <RotateCcw size={18} />
          </button>
        )}
      </div>
    </div>
  );
};
