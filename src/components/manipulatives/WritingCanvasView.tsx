import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Volume2 } from 'lucide-react';
import { playPop, playTap, speakText } from '../../audio/soundEngine';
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

export const WritingCanvasView: React.FC<WritingCanvasProps> = ({
  challenge,
  soundEnabled,
  voiceEnabled,
  scaffoldLevel,
  locked,
  onComplete,
}) => {
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<Stroke | null>(null);
  const [status, setStatus] = useState<'drawing' | 'messy' | 'passed'>('drawing');
  const [mistakes, setMistakes] = useState(0);
  const [cometPt, setCometPt] = useState<Point | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const evalTimerRef = useRef<number | null>(null);
  const clearTimerRef = useRef<number | null>(null);

  const glyph = challenge.targetGlyph.toUpperCase();
  const template = GLYPH_TEMPLATES[glyph] ?? [];
  const isFreehand = scaffoldLevel === 0;
  const nextStroke =
    scaffoldLevel >= 1 &&
    !activeStroke &&
    status !== 'passed' &&
    strokes.length > 0 &&
    strokes.length < template.length
      ? template[strokes.length]
      : null;
  const nextStrokeStart = nextStroke?.[0] ?? null;

  // Animated stardust comet shows proper stroke direction before drawing AND for next strokes!
  useEffect(() => {
    if (
      scaffoldLevel < 1 ||
      activeStroke ||
      status === 'passed' ||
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
    // For tiny dot strokes (e.g. Ä / Ö dots), the glowing next-stroke start dot is clearer than a moving comet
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
  }, [challenge.id, scaffoldLevel, strokes.length, activeStroke, status]);

  useEffect(() => {
    setStrokes([]);
    setActiveStroke(null);
    setStatus('drawing');
    setMistakes(0);
    if (evalTimerRef.current) window.clearTimeout(evalTimerRef.current);
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    return () => {
      if (evalTimerRef.current) window.clearTimeout(evalTimerRef.current);
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    };
  }, [challenge.id]);

  const getNormPoint = (e: React.PointerEvent<SVGSVGElement>): Point => {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (locked || status === 'passed') return;
    if (evalTimerRef.current) window.clearTimeout(evalTimerRef.current);
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormPoint(e);
    setStatus('drawing');
    setActiveStroke([pt]);
    playPop(soundEnabled, strokes.length);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeStroke || locked || status === 'passed') return;
    const pt = getNormPoint(e);
    const last = activeStroke[activeStroke.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.6) {
      setActiveStroke((prev) => (prev ? [...prev, pt] : [pt]));
    }
  };

  const handlePointerUp = () => {
    if (!activeStroke || locked || status === 'passed') return;
    const nextStrokes = [...strokes, activeStroke];
    setStrokes(nextStrokes);
    setActiveStroke(null);

    // Give generous 1150ms breathing room between strokes of multi-stroke letters (A, E, H, K, Ä, Ö)
    const evalDelayMs = nextStrokes.length < template.length ? 1150 : 480;
    evalTimerRef.current = window.setTimeout(() => {
      const res = evaluateGlyphDrawing(glyph, nextStrokes, isFreehand);
      if (res.passed) {
        setStatus('passed');
        onComplete(mistakes);
      } else if (res.tooMessy) {
        setStatus('messy');
        setMistakes((m) => m + 1);
        clearTimerRef.current = window.setTimeout(() => {
          setStrokes([]);
          setStatus('drawing');
        }, 620);
      }
    }, evalDelayMs);
  };

  return (
    <div className="manipulative-stack">
      {/* Context badge: emoji + missing-letter word mask (e.g. 🐱 _ISSA) or model glyph */}
      <div className="writing-header-row">
        {(challenge.contextEmoji || challenge.wordMask || isFreehand) && (
          <button
            type="button"
            className="writing-context-pill"
            onClick={() =>
              speakText(
                challenge.speakAudio ?? challenge.contextWord ?? glyph,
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
              isFreehand && <span className="writing-model-glyph">{glyph}</span>
            )}
            <Volume2 size={16} className="cyan-text" />
          </button>
        )}
      </div>

      {/* Starlight Drawing Slate */}
      <div
        className={`writing-slate ${status === 'passed' ? 'is-passed' : ''} ${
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
                key={`tpl-${idx}`}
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
            <path key={`s-${idx}`} d={toSvgPath(st)} className="writing-ink" />
          ))}
          {activeStroke && <path d={toSvgPath(activeStroke)} className="writing-ink live" />}
        </svg>

        {strokes.length > 0 && status !== 'passed' && (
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
