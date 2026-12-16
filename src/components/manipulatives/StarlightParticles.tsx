import React, { useEffect, useRef } from 'react';

export interface StarlightParticlesProps {
  burstKey: number;
  isMastery?: boolean;
}

interface StarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  age: number;
  life: number;
  twinkleSpeed: number;
  twinklePhase: number;
}

const STANDARD_COLORS = ['#ffd166', '#ffe699', '#5ce1e6', '#34d399', '#ffffff'];
const MASTERY_COLORS = ['#ffd166', '#ffe699', '#5ce1e6', '#34d399', '#c4b5fd', '#ffffff'];

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  rotation: number,
  color: string,
  alpha: number
) {
  const innerR = outerR * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // Soft outer glow halo (faster than shadowBlur on iPad Safari)
  ctx.globalAlpha = alpha * 0.32;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 1.18, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 4-point starlight silhouette
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Bright warm-white core sparkle
  ctx.globalAlpha = Math.min(1, alpha * 1.15);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export const StarlightParticles: React.FC<StarlightParticlesProps> = ({
  burstKey,
  isMastery = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<StarParticle[]>([]);
  const rafIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    if (burstKey <= 0 || typeof window === 'undefined') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const count = reducedMotion ? 16 : isMastery ? 46 : 28;
    const palette = isMastery ? MASTERY_COLORS : STANDARD_COLORS;
    const origins = isMastery
      ? [
          { x: width * 0.5, y: height * 0.42 },
          { x: width * 0.28, y: height * 0.48 },
          { x: width * 0.72, y: height * 0.48 },
        ]
      : [{ x: width * 0.5, y: height * 0.42 }];

    for (let i = 0; i < count; i++) {
      const origin = origins[i % origins.length];
      const spreadAngle =
        (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed =
        (isMastery ? 170 : 140) + Math.random() * (isMastery ? 290 : 210);
      const liftBias = isMastery ? -155 : -115;

      particlesRef.current.push({
        x: origin.x + (Math.random() - 0.5) * 28,
        y: origin.y + (Math.random() - 0.5) * 22,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed + liftBias,
        size: (isMastery ? 6.5 : 5.5) + Math.random() * 6.5,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 5.2,
        color: palette[Math.floor(Math.random() * palette.length)],
        age: 0,
        life: (isMastery ? 1.05 : 0.85) + Math.random() * 0.55,
        twinkleSpeed: 10 + Math.random() * 10,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }

    const startLoop = () => {
      if (rafIdRef.current !== null) return;
      lastTimeRef.current = performance.now();

      const step = (now: number) => {
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          rafIdRef.current = null;
          return;
        }

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
        lastTimeRef.current = now;

        const w = window.innerWidth;
        const h = window.innerHeight;
        const curDpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== Math.round(w * curDpr) || canvas.height !== Math.round(h * curDpr)) {
          canvas.width = Math.round(w * curDpr);
          canvas.height = Math.round(h * curDpr);
        }

        ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        const gravity = 320;
        const drag = Math.pow(0.982, dt * 60);
        const alive: StarParticle[] = [];

        for (const p of particlesRef.current) {
          p.age += dt;
          if (p.age >= p.life) continue;

          p.vx *= drag;
          p.vy = p.vy * drag + gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rotation += p.vRot * dt;

          const progress = p.age / p.life;
          const fadeOut = Math.pow(1 - progress, 1.35);
          const fadeIn = Math.min(1, p.age / 0.08);
          const twinkle = 0.62 + 0.38 * Math.sin(p.age * p.twinkleSpeed + p.twinklePhase);
          const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut * twinkle));
          const scale = 0.7 + 0.35 * (1 - progress * 0.4);

          drawFourPointStar(ctx, p.x, p.y, p.size * scale, p.rotation, p.color, alpha);
          alive.push(p);
        }

        particlesRef.current = alive;

        if (alive.length > 0) {
          rafIdRef.current = window.requestAnimationFrame(step);
        } else {
          ctx.clearRect(0, 0, w, h);
          rafIdRef.current = null;
        }
      };

      rafIdRef.current = window.requestAnimationFrame(step);
    };

    startLoop();
  }, [burstKey, isMastery]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      particlesRef.current = [];
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="starlight-canvas"
      style={{ pointerEvents: 'none' }}
      aria-hidden="true"
    />
  );
};
