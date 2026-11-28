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

  const svgRef = useRef<SVGSVGElement | null>(null);
  const evalTimerRef = useRef<number | null>(null);

  const glyph = challenge.targetGlyph.toUpperCase();
  const template = GLYPH_TEMPLATES[glyph] ?? [];
  // Stage 0 = true freehand blank slate (Karin James fMRI!)
  const isFreehand = scaffoldLevel === 0;

  useEffect(() => {
    setStrokes([]);
    setActiveStroke(null);
    setStatus('drawing');
    setMistakes(0);
    if (evalTimerRef.current) window.clearTimeout(evalTimerRef.current);
    return () => {
      if (evalTimerRef.current) window.clearTimeout(evalTimerRef.current);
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

    // Wait briefly so multi-stroke letters (A, E, K, T, 4) can add their next stroke seamlessly
    evalTimerRef.current = window.setTimeout(() => {
      const res = evaluateGlyphDrawing(glyph, nextStrokes, isFreehand);
      if (res.passed) {
        setStatus('passed');
        onComplete(mistakes);
      } else if (res.tooMessy) {
        setStatus('messy');
        setMistakes((m) => m + 1);
        window.setTimeout(() => {
          setStrokes([]);
          setStatus('drawing');
        }, 650);
      }
    }, 520);
  };

  const firstPt = template[0]?.[0];

  return (
    <div className="manipulative-stack">
      {/* Compact context badge (emoji + model glyph in freehand mode!) */}
      <div className="writing-header-row">
        {challenge.contextEmoji && (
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
            <span className="writing-ctx-emoji">{challenge.contextEmoji}</span>
            {isFreehand && <span className="writing-model-glyph">{glyph}</span>}
            <Volume2 size={16} className="cyan-text" />
          </button>
        )}
        {!challenge.contextEmoji && isFreehand && (
          <div className="writing-context-pill">
            <span className="writing-model-glyph">{glyph}</span>
          </div>
        )}
      </div>

      {/* Luminous Starlight Drawing Slate */}
      <div className={`writing-slate ${status === 'passed' ? 'is-passed' : ''} ${status === 'messy' ? 'is-messy' : ''}`}>
        <svg
          ref={svgRef}
          className="writing-svg"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Soft baseline */}
          <line
            x1={24}
            y1={SIZE * 0.88}
            x2={SIZE - 24}
            y2={SIZE * 0.88}
            className="writing-baseline"
          />

          {/* Fading scaffold guide (Level 2 = soft guide + start pulse, Level 1 = faint ghost, Level 0 = BLANK!) */}
          {scaffoldLevel >= 1 &&
            template.map((st, idx) => (
              <path
                key={`tpl-${idx}`}
                d={toSvgPath(st)}
                className={`writing-guide ${scaffoldLevel === 2 ? 'strong' : 'faint'}`}
              />
            ))}

          {scaffoldLevel >= 1 && firstPt && strokes.length === 0 && !activeStroke && (
            <circle
              cx={(firstPt.x / 100) * SIZE}
              cy={(firstPt.y / 100) * SIZE}
              r={10}
              className="writing-start-dot"
            />
          )}

          {/* Child's glowing stardust ink */}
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
