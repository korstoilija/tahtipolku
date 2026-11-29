/**
 * Normalized stroke templates (0..100 coordinate box) for Finnish letters & digits,
 * plus a toddler-friendly geometric stroke recognizer (Karin James fMRI freehand protocol:
 * accepts authentic wobbly self-generated shapes while rejecting dots & random scribbles!).
 */

export type Point = { x: number; y: number };
export type Stroke = Point[];

export const GLYPH_TEMPLATES: Record<string, Stroke[]> = {
  // Digits 0-9
  '0': [[{ x: 50, y: 12 }, { x: 24, y: 26 }, { x: 20, y: 50 }, { x: 26, y: 78 }, { x: 50, y: 88 }, { x: 74, y: 78 }, { x: 80, y: 50 }, { x: 74, y: 24 }, { x: 50, y: 12 }]],
  '1': [[{ x: 38, y: 24 }, { x: 52, y: 12 }, { x: 52, y: 88 }]],
  '2': [[{ x: 26, y: 28 }, { x: 46, y: 12 }, { x: 72, y: 22 }, { x: 70, y: 44 }, { x: 24, y: 86 }, { x: 78, y: 86 }]],
  '3': [[{ x: 28, y: 20 }, { x: 64, y: 14 }, { x: 74, y: 32 }, { x: 48, y: 48 }, { x: 76, y: 66 }, { x: 64, y: 86 }, { x: 26, y: 82 }]],
  '4': [[{ x: 62, y: 14 }, { x: 22, y: 62 }, { x: 80, y: 62 }], [{ x: 64, y: 14 }, { x: 64, y: 88 }]],
  '5': [[{ x: 74, y: 14 }, { x: 30, y: 14 }, { x: 28, y: 46 }, { x: 66, y: 48 }, { x: 76, y: 68 }, { x: 58, y: 86 }, { x: 26, y: 82 }]],
  '6': [[{ x: 68, y: 16 }, { x: 34, y: 34 }, { x: 24, y: 64 }, { x: 44, y: 88 }, { x: 74, y: 76 }, { x: 72, y: 52 }, { x: 44, y: 46 }, { x: 26, y: 60 }]],
  '7': [[{ x: 24, y: 16 }, { x: 78, y: 16 }, { x: 40, y: 88 }]],
  '8': [[{ x: 50, y: 48 }, { x: 28, y: 32 }, { x: 50, y: 12 }, { x: 72, y: 32 }, { x: 50, y: 48 }, { x: 24, y: 70 }, { x: 50, y: 88 }, { x: 76, y: 70 }, { x: 50, y: 48 }]],
  '9': [[{ x: 72, y: 34 }, { x: 50, y: 14 }, { x: 26, y: 30 }, { x: 48, y: 52 }, { x: 74, y: 36 }, { x: 66, y: 74 }, { x: 42, y: 88 }]],

  // Core Finnish Letters
  A: [[{ x: 50, y: 12 }, { x: 20, y: 88 }], [{ x: 50, y: 12 }, { x: 80, y: 88 }], [{ x: 30, y: 60 }, { x: 70, y: 60 }]],
  B: [[{ x: 28, y: 12 }, { x: 28, y: 88 }], [{ x: 28, y: 12 }, { x: 66, y: 18 }, { x: 68, y: 38 }, { x: 28, y: 48 }, { x: 72, y: 58 }, { x: 72, y: 80 }, { x: 28, y: 88 }]],
  C: [[{ x: 76, y: 24 }, { x: 50, y: 12 }, { x: 24, y: 32 }, { x: 24, y: 68 }, { x: 50, y: 88 }, { x: 76, y: 76 }]],
  D: [[{ x: 28, y: 12 }, { x: 28, y: 88 }], [{ x: 28, y: 12 }, { x: 68, y: 24 }, { x: 76, y: 50 }, { x: 68, y: 76 }, { x: 28, y: 88 }]],
  E: [[{ x: 28, y: 12 }, { x: 28, y: 88 }], [{ x: 28, y: 12 }, { x: 74, y: 12 }], [{ x: 28, y: 50 }, { x: 66, y: 50 }], [{ x: 28, y: 88 }, { x: 74, y: 88 }]],
  F: [[{ x: 28, y: 12 }, { x: 28, y: 88 }], [{ x: 28, y: 12 }, { x: 76, y: 12 }], [{ x: 28, y: 50 }, { x: 66, y: 50 }]],
  G: [[{ x: 74, y: 24 }, { x: 48, y: 12 }, { x: 22, y: 34 }, { x: 22, y: 68 }, { x: 48, y: 88 }, { x: 76, y: 74 }, { x: 76, y: 54 }, { x: 52, y: 54 }]],
  H: [[{ x: 26, y: 12 }, { x: 26, y: 88 }], [{ x: 74, y: 12 }, { x: 74, y: 88 }], [{ x: 26, y: 50 }, { x: 74, y: 50 }]],
  I: [[{ x: 50, y: 12 }, { x: 50, y: 88 }]],
  J: [[{ x: 64, y: 12 }, { x: 64, y: 70 }, { x: 46, y: 88 }, { x: 26, y: 76 }]],
  K: [[{ x: 28, y: 12 }, { x: 28, y: 88 }], [{ x: 74, y: 14 }, { x: 28, y: 52 }, { x: 76, y: 88 }]],
  L: [[{ x: 30, y: 12 }, { x: 30, y: 86 }, { x: 74, y: 86 }]],
  M: [[{ x: 18, y: 88 }, { x: 22, y: 14 }, { x: 50, y: 56 }, { x: 78, y: 14 }, { x: 82, y: 88 }]],
  N: [[{ x: 24, y: 88 }, { x: 24, y: 14 }, { x: 76, y: 86 }, { x: 76, y: 14 }]],
  O: [[{ x: 50, y: 12 }, { x: 22, y: 30 }, { x: 20, y: 66 }, { x: 50, y: 88 }, { x: 80, y: 66 }, { x: 78, y: 30 }, { x: 50, y: 12 }]],
  P: [[{ x: 28, y: 12 }, { x: 28, y: 88 }], [{ x: 28, y: 12 }, { x: 68, y: 18 }, { x: 72, y: 38 }, { x: 60, y: 52 }, { x: 28, y: 52 }]],
  R: [[{ x: 28, y: 12 }, { x: 28, y: 88 }], [{ x: 28, y: 12 }, { x: 68, y: 18 }, { x: 68, y: 44 }, { x: 28, y: 52 }], [{ x: 46, y: 52 }, { x: 76, y: 88 }]],
  S: [[{ x: 72, y: 22 }, { x: 50, y: 12 }, { x: 26, y: 24 }, { x: 32, y: 44 }, { x: 68, y: 56 }, { x: 74, y: 76 }, { x: 50, y: 88 }, { x: 24, y: 78 }]],
  T: [[{ x: 20, y: 14 }, { x: 80, y: 14 }], [{ x: 50, y: 14 }, { x: 50, y: 88 }]],
  U: [[{ x: 24, y: 14 }, { x: 24, y: 68 }, { x: 44, y: 88 }, { x: 64, y: 86 }, { x: 76, y: 68 }, { x: 76, y: 14 }]],
  V: [[{ x: 20, y: 14 }, { x: 50, y: 88 }, { x: 80, y: 14 }]],
  W: [[{ x: 14, y: 14 }, { x: 30, y: 88 }, { x: 50, y: 44 }, { x: 70, y: 88 }, { x: 86, y: 14 }]],
  Y: [[{ x: 22, y: 14 }, { x: 50, y: 50 }], [{ x: 78, y: 14 }, { x: 50, y: 50 }, { x: 50, y: 88 }]],
  Ä: [[{ x: 50, y: 24 }, { x: 22, y: 88 }], [{ x: 50, y: 24 }, { x: 78, y: 88 }], [{ x: 32, y: 64 }, { x: 68, y: 64 }], [{ x: 36, y: 10 }, { x: 38, y: 14 }], [{ x: 62, y: 10 }, { x: 64, y: 14 }]],
  Ö: [[{ x: 50, y: 24 }, { x: 24, y: 40 }, { x: 24, y: 72 }, { x: 50, y: 88 }, { x: 76, y: 72 }, { x: 76, y: 40 }, { x: 50, y: 24 }], [{ x: 36, y: 10 }, { x: 38, y: 14 }], [{ x: 62, y: 10 }, { x: 64, y: 14 }]],

  // Lowercase Finnish Letters (a-ö, single-story school print)
  a: [[{ x: 68, y: 44 }, { x: 50, y: 36 }, { x: 28, y: 46 }, { x: 26, y: 68 }, { x: 46, y: 86 }, { x: 68, y: 74 }], [{ x: 70, y: 36 }, { x: 70, y: 86 }]],
  b: [[{ x: 30, y: 12 }, { x: 30, y: 86 }], [{ x: 30, y: 50 }, { x: 52, y: 38 }, { x: 74, y: 52 }, { x: 74, y: 74 }, { x: 52, y: 86 }, { x: 30, y: 76 }]],
  c: [[{ x: 72, y: 44 }, { x: 50, y: 36 }, { x: 28, y: 50 }, { x: 28, y: 72 }, { x: 50, y: 86 }, { x: 72, y: 78 }]],
  d: [[{ x: 70, y: 50 }, { x: 48, y: 38 }, { x: 26, y: 52 }, { x: 26, y: 74 }, { x: 48, y: 86 }, { x: 70, y: 76 }], [{ x: 70, y: 12 }, { x: 70, y: 86 }]],
  e: [[{ x: 28, y: 60 }, { x: 74, y: 60 }, { x: 70, y: 44 }, { x: 50, y: 36 }, { x: 28, y: 50 }, { x: 28, y: 74 }, { x: 50, y: 86 }, { x: 72, y: 78 }]],
  f: [[{ x: 68, y: 18 }, { x: 54, y: 12 }, { x: 44, y: 24 }, { x: 44, y: 86 }], [{ x: 28, y: 44 }, { x: 66, y: 44 }]],
  g: [[{ x: 70, y: 44 }, { x: 50, y: 34 }, { x: 28, y: 46 }, { x: 28, y: 64 }, { x: 50, y: 74 }, { x: 70, y: 62 }], [{ x: 70, y: 34 }, { x: 70, y: 82 }, { x: 54, y: 94 }, { x: 32, y: 88 }]],
  h: [[{ x: 28, y: 12 }, { x: 28, y: 86 }], [{ x: 28, y: 54 }, { x: 48, y: 38 }, { x: 68, y: 48 }, { x: 70, y: 86 }]],
  i: [[{ x: 50, y: 36 }, { x: 50, y: 86 }], [{ x: 50, y: 14 }, { x: 50, y: 18 }]],
  j: [[{ x: 58, y: 36 }, { x: 58, y: 80 }, { x: 44, y: 92 }, { x: 28, y: 84 }], [{ x: 58, y: 14 }, { x: 58, y: 18 }]],
  k: [[{ x: 30, y: 12 }, { x: 30, y: 86 }], [{ x: 68, y: 40 }, { x: 30, y: 64 }, { x: 72, y: 86 }]],
  l: [[{ x: 50, y: 12 }, { x: 50, y: 86 }]],
  m: [[{ x: 18, y: 38 }, { x: 18, y: 86 }], [{ x: 18, y: 52 }, { x: 34, y: 38 }, { x: 50, y: 50 }, { x: 50, y: 86 }], [{ x: 50, y: 52 }, { x: 66, y: 38 }, { x: 82, y: 50 }, { x: 82, y: 86 }]],
  n: [[{ x: 28, y: 38 }, { x: 28, y: 86 }], [{ x: 28, y: 52 }, { x: 50, y: 38 }, { x: 72, y: 50 }, { x: 72, y: 86 }]],
  o: [[{ x: 50, y: 36 }, { x: 26, y: 50 }, { x: 26, y: 74 }, { x: 50, y: 86 }, { x: 74, y: 74 }, { x: 74, y: 50 }, { x: 50, y: 36 }]],
  p: [[{ x: 30, y: 34 }, { x: 30, y: 94 }], [{ x: 30, y: 44 }, { x: 52, y: 34 }, { x: 74, y: 46 }, { x: 74, y: 66 }, { x: 52, y: 76 }, { x: 30, y: 66 }]],
  r: [[{ x: 34, y: 38 }, { x: 34, y: 86 }], [{ x: 34, y: 52 }, { x: 52, y: 38 }, { x: 70, y: 42 }]],
  s: [[{ x: 68, y: 44 }, { x: 50, y: 36 }, { x: 30, y: 46 }, { x: 36, y: 58 }, { x: 66, y: 66 }, { x: 70, y: 78 }, { x: 50, y: 86 }, { x: 28, y: 80 }]],
  t: [[{ x: 46, y: 16 }, { x: 46, y: 78 }, { x: 58, y: 86 }, { x: 70, y: 82 }], [{ x: 28, y: 40 }, { x: 66, y: 40 }]],
  u: [[{ x: 28, y: 38 }, { x: 28, y: 74 }, { x: 46, y: 86 }, { x: 64, y: 80 }, { x: 72, y: 68 }], [{ x: 72, y: 38 }, { x: 72, y: 86 }]],
  v: [[{ x: 26, y: 38 }, { x: 50, y: 86 }, { x: 74, y: 38 }]],
  w: [[{ x: 16, y: 38 }, { x: 32, y: 86 }, { x: 50, y: 54 }, { x: 68, y: 86 }, { x: 84, y: 38 }]],
  y: [[{ x: 28, y: 36 }, { x: 50, y: 72 }], [{ x: 72, y: 36 }, { x: 40, y: 94 }]],
  ä: [[{ x: 68, y: 44 }, { x: 50, y: 36 }, { x: 28, y: 46 }, { x: 26, y: 68 }, { x: 46, y: 86 }, { x: 68, y: 74 }], [{ x: 70, y: 36 }, { x: 70, y: 86 }], [{ x: 36, y: 14 }, { x: 38, y: 18 }], [{ x: 62, y: 14 }, { x: 64, y: 18 }]],
  ö: [[{ x: 50, y: 36 }, { x: 26, y: 50 }, { x: 26, y: 74 }, { x: 50, y: 86 }, { x: 74, y: 74 }, { x: 74, y: 50 }, { x: 50, y: 36 }], [{ x: 36, y: 14 }, { x: 38, y: 18 }], [{ x: 62, y: 14 }, { x: 64, y: 18 }]],
};

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Resamples a stroke into evenly spaced points every `step` units */
function sampleStrokes(strokes: Stroke[], step = 4): Point[] {
  const out: Point[] = [];
  for (const s of strokes) {
    if (s.length === 0) continue;
    out.push(s[0]);
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1];
      const b = s[i];
      const d = dist(a, b);
      const steps = Math.max(1, Math.ceil(d / step));
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
  }
  return out;
}

function strokeTotalLength(strokes: Stroke[]): number {
  let len = 0;
  for (const s of strokes) {
    for (let i = 1; i < s.length; i++) {
      len += dist(s[i - 1], s[i]);
    }
  }
  return len;
}

function getNormTransform(pts: Point[]): (p: Point) => Point {
  if (pts.length === 0) return (p) => p;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const w = Math.max(12, maxX - minX);
  const h = Math.max(12, maxY - minY);
  const scale = 74 / Math.max(w, h);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return (p) => ({
    x: 50 + (p.x - cx) * scale,
    y: 50 + (p.y - cy) * scale,
  });
}

export interface EvaluationResult {
  passed: boolean;
  coverage: number;
  precision: number;
  tooShort: boolean;
  tooMessy: boolean;
}

/**
 * Evaluates a child's drawn strokes (in 0..100 normalized canvas space)
 * against a target letter/digit template.
 *
 * - In guided mode (freehand=false), compares in canvas space.
 * - In freehand blank-slate mode (freehand=true), normalizes scale & position
 *   so a letter drawn slightly smaller or off-center still passes cleanly!
 */
export function evaluateGlyphDrawing(
  glyph: string,
  drawnStrokes: Stroke[],
  freehand: boolean
): EvaluationResult {
  const exactTemplate = GLYPH_TEMPLATES[glyph];
  const resolvedGlyph = exactTemplate ? glyph : glyph.toUpperCase();
  const template = exactTemplate ?? GLYPH_TEMPLATES[glyph.toUpperCase()];
  if (!template) {
    return { passed: true, coverage: 1, precision: 1, tooShort: false, tooMessy: false };
  }

  const drawnLen = strokeTotalLength(drawnStrokes);
  const tplLen = strokeTotalLength(template);

  // Reject tiny taps / dots
  if (drawnLen < Math.max(24, tplLen * 0.42)) {
    return { passed: false, coverage: 0, precision: 0, tooShort: true, tooMessy: false };
  }

  // Reject wild scribbling (way too much ink!)
  if (drawnLen > tplLen * 2.8 + 90) {
    return { passed: false, coverage: 0, precision: 0, tooShort: false, tooMessy: true };
  }

  const rawTplPts = sampleStrokes(template, 4);
  const rawDrawnPts = sampleStrokes(drawnStrokes, 4);

  const tplTransform = freehand ? getNormTransform(rawTplPts) : (p: Point) => p;
  const tplPts = rawTplPts.map(tplTransform);
  const drawnTransform = freehand ? getNormTransform(rawDrawnPts) : (p: Point) => p;
  const drawnPts = rawDrawnPts.map(drawnTransform);

  // Tolerance radius generous for young fingers (17/100 units)
  const radius = freehand ? 19 : 17;

  // Coverage: how much of the letter skeleton did she actually draw?
  let covered = 0;
  for (const tp of tplPts) {
    let minD = Infinity;
    for (const dp of drawnPts) {
      const d = dist(tp, dp);
      if (d < minD) minD = d;
    }
    if (minD <= radius) covered++;
  }
  const coverage = covered / Math.max(1, tplPts.length);

  // Precision: how much of her ink actually belongs to the letter (blocks full-screen scribbles!)?
  let accurate = 0;
  for (const dp of drawnPts) {
    let minD = Infinity;
    for (const tp of tplPts) {
      const d = dist(dp, tp);
      if (d < minD) minD = d;
    }
    if (minD <= radius + 3) accurate++;
  }
  const precision = accurate / Math.max(1, drawnPts.length);

  // Ä, Ö, ä, ö, i, and j require explicit upper dot strokes covering the y < 28 dot region
  // so drawing plain A, O, a, o, or dotless i/j never passes!
  let hasRequiredDots = true;
  if (
    resolvedGlyph === 'Ä' ||
    resolvedGlyph === 'Ö' ||
    resolvedGlyph === 'ä' ||
    resolvedGlyph === 'ö' ||
    resolvedGlyph === 'i' ||
    resolvedGlyph === 'j'
  ) {
    const tplDotStrokes = template.filter(
      (stroke) => stroke.length > 0 && stroke.every((p) => p.y < 28)
    );
    const tplDotPts = sampleStrokes(tplDotStrokes, 4).map(tplTransform);
    const upperDotStrokes = drawnStrokes.filter((stroke) => {
      if (stroke.length === 0) return false;
      const mapped = stroke.map(drawnTransform);
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of mapped) {
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      return minY < 28 && maxY < 38;
    });

    const upperDotPts = sampleStrokes(upperDotStrokes, 4).map(drawnTransform);
    if (upperDotPts.length === 0 || tplDotPts.length === 0) {
      hasRequiredDots = false;
    } else {
      let dotsCovered = 0;
      for (const tp of tplDotPts) {
        let minD = Infinity;
        for (const dp of upperDotPts) {
          const d = dist(tp, dp);
          if (d < minD) minD = d;
        }
        if (minD <= radius + 3) dotsCovered++;
      }
      hasRequiredDots = dotsCovered / tplDotPts.length >= 0.75;
    }
  }

  const passed = coverage >= 0.66 && precision >= 0.62 && hasRequiredDots;
  return {
    passed,
    coverage,
    precision,
    tooShort: false,
    tooMessy: precision < 0.45,
  };
}
