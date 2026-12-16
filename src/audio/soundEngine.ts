/**
 * Pok Pok / Montessori Acoustic Soundscape + 0ms Offline-First Finnish Voice Engine
 *
 * 1. Pure Web Audio acoustic synthesis (0 external SFX files):
 *    Warm birch wood blocks, rosewood marimba, thumb kalimba, nylon concert harp,
 *    felt-hammer celesta, muted cello pizzicato, breathy woodwind chirps, and a
 *    whisper-quiet Scandinavian generative lullaby.
 * 2. Offline-first Finnish touch-to-hear phonics engine:
 *    - Checks pre-baked studio MP3 bundle (/audio/manifest.json) -> 100% offline on iPad!
 *    - Falls back to live Gemini Neural /api/tts if dev server is running.
 *    - Falls back to browser fi-FI Web Speech only if completely uncached & offline.
 */

export type FinnishVoiceId = 'Aoede' | 'Leda' | 'Kore' | 'Puck';

const VOICE_STORAGE_KEY = 'tahtipolku_voice_v1';

let audioCtx: AudioContext | null = null;
let masterBusGain: GainNode | null = null;
let warmthFilterNode: BiquadFilterNode | null = null;
let ambientBusGain: GainNode | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;
let cachedNoiseCtx: AudioContext | null = null;

let activeSource: AudioBufferSourceNode | null = null;
let activeAbort: AbortController | null = null;
let speechGeneration = 0;

let bakedManifest: Record<string, string> = {};
let manifestLoadedPromise: Promise<void> | null = null;

const bufferCache = new Map<string, AudioBuffer>();
const inflightFetches = new Map<string, Promise<AudioBuffer | null>>();

// Ambient generative Scandinavian lullaby state
let ambientEnabled = false;
let ambientTimerId: number | null = null;
let ambientStepCount = 0;
let ambientScaleIdx = 3; // Starts warmly around G4
let visibilityListenerAttached = false;

// Companion greeting motif counter for subtle organic variety
let companionChirpIndex = 0;

export const PRAISE_PHRASES = [
  'Hienoa!',
  'Loistavaa!',
  'Taitavaa!',
  'Mahtavaa!',
  'Oikein meni!',
  'Upeaa!',
  'Sait sen kiinni!',
  'Tarkkaa työtä!',
  'Juuri niin!',
  'Keksit sen!',
  'Vau, hienosti!',
  'Kauniisti tehty!',
  'Aivan oikein!',
  'Hyvä oivallus!',
];

export function randomFinnishPraise(): string {
  return PRAISE_PHRASES[Math.floor(Math.random() * PRAISE_PHRASES.length)];
}

function resolvePublicUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const cleanRel = relPath.replace(/^\//, '');
  return `${base.endsWith('/') ? base : `${base}/`}${cleanRel}`;
}

function ensureManifestLoaded(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!manifestLoadedPromise) {
    manifestLoadedPromise = fetch(resolvePublicUrl('audio/manifest.json'))
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: Record<string, string>) => {
        bakedManifest = data ?? {};
      })
      .catch(() => {
        bakedManifest = {};
      });
  }
  return manifestLoadedPromise;
}

// Kick off manifest load immediately at app boot
if (typeof window !== 'undefined') {
  void ensureManifestLoaded();
}

export function getSelectedVoice(): FinnishVoiceId {
  try {
    const saved = localStorage.getItem(VOICE_STORAGE_KEY);
    if (saved === 'Aoede' || saved === 'Leda' || saved === 'Kore' || saved === 'Puck') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'Aoede';
}

export function setSelectedVoice(voice: FinnishVoiceId): void {
  try {
    localStorage.setItem(VOICE_STORAGE_KEY, voice);
  } catch {
    // ignore
  }
}

function ensureStudioBus(ctx: AudioContext): GainNode {
  if (masterBusGain && warmthFilterNode && masterBusGain.context === ctx) {
    return masterBusGain;
  }

  // Soft studio warmth filter: removes harsh digital highs while keeping crisp wood & harp sparkle
  const warmth = ctx.createBiquadFilter();
  warmth.type = 'lowpass';
  warmth.frequency.setValueAtTime(4800, ctx.currentTime);
  warmth.Q.setValueAtTime(0.55, ctx.currentTime);

  // Gentle master compressor prevents clipping during rapid child taps or combo chords
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-14, ctx.currentTime);
  compressor.knee.setValueAtTime(18, ctx.currentTime);
  compressor.ratio.setValueAtTime(3, ctx.currentTime);
  compressor.attack.setValueAtTime(0.004, ctx.currentTime);
  compressor.release.setValueAtTime(0.14, ctx.currentTime);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.92, ctx.currentTime);

  master.connect(warmth);
  warmth.connect(compressor);
  compressor.connect(ctx.destination);

  masterBusGain = master;
  warmthFilterNode = warmth;

  // Dedicated ambient bus feeding the same warm room filter so ambient can fade cleanly
  const ambient = ctx.createGain();
  ambient.gain.setValueAtTime(ambientEnabled ? 1.0 : 0.0001, ctx.currentTime);
  ambient.connect(warmth);
  ambientBusGain = ambient;

  return master;
}

function getAmbientBus(ctx: AudioContext): GainNode {
  ensureStudioBus(ctx);
  if (!ambientBusGain || ambientBusGain.context !== ctx) {
    const ambient = ctx.createGain();
    ambient.gain.setValueAtTime(ambientEnabled ? 1.0 : 0.0001, ctx.currentTime);
    ambient.connect(warmthFilterNode ?? ctx.destination);
    ambientBusGain = ambient;
  }
  return ambientBusGain;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseCtx === ctx) {
    return cachedNoiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.12));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Gently smoothed pink-ish noise for warm wooden mallets and soft breath air
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.35 * white) / 1.35;
    data[i] = last * 1.8;
  }
  cachedNoiseBuffer = buffer;
  cachedNoiseCtx = ctx;
  return buffer;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    const ctxRef = audioCtx;
    ctxRef
      .resume()
      .then(() => {
        if (ambientEnabled && !isDocumentHidden() && ctxRef.state === 'running') {
          fadeAmbientBus(ctxRef, 1.0, 0.45);
          scheduleNextAmbientNote(900);
        }
      })
      .catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    ensureStudioBus(ctx);
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
    if (ambientEnabled && !isDocumentHidden()) {
      fadeAmbientBus(ctx, 1.0, 0.45);
      scheduleNextAmbientNote(750);
    }
  } catch {
    // ignore
  }
}

/* ============================================================================
 * Organic Acoustic Web Audio Synthesis Primitives (Pok Pok / Montessori feel)
 * ========================================================================== */

/**
 * Short filtered noise transient used for wooden mallet knocks, felt hammers, and soft breath.
 */
function playFilteredBurst(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  durationSec: number,
  centerFreq: number,
  q: number,
  volume: number,
  attackSec = 0.002
) {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(Math.min(centerFreq, 3400), startTime);
  filter.Q.setValueAtTime(q, startTime);

  const gain = ctx.createGain();
  const safeAttack = Math.min(attackSec, durationSec * 0.4);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), startTime + safeAttack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  src.start(startTime);
  src.stop(startTime + durationSec + 0.015);
}

/**
 * Hollow birch-wood block tap: filtered triangle body + natural 2.74x hollow cavity mode + mallet pop.
 */
function playWoodBlock(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  volume = 0.1,
  durationSec = 0.075
) {
  // Resonant hollow birch fundamental
  const body = ctx.createOscillator();
  const bodyFilter = ctx.createBiquadFilter();
  const bodyGain = ctx.createGain();

  body.type = 'triangle';
  body.frequency.setValueAtTime(freq * 1.15, startTime);
  body.frequency.exponentialRampToValueAtTime(freq, startTime + 0.013);

  bodyFilter.type = 'lowpass';
  bodyFilter.frequency.setValueAtTime(Math.min(freq * 3.1, 2600), startTime);
  bodyFilter.Q.setValueAtTime(0.85, startTime);

  bodyGain.gain.setValueAtTime(0.0001, startTime);
  bodyGain.gain.exponentialRampToValueAtTime(volume, startTime + 0.004);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  body.connect(bodyFilter);
  bodyFilter.connect(bodyGain);
  bodyGain.connect(dest);
  body.start(startTime);
  body.stop(startTime + durationSec + 0.02);

  // Authentic wooden cavity resonance (~2.74x overtone, short decay)
  const cavityFreq = freq * 2.74;
  if (cavityFreq < 3400) {
    const cavity = ctx.createOscillator();
    const cavityGain = ctx.createGain();
    cavity.type = 'sine';
    cavity.frequency.setValueAtTime(cavityFreq, startTime);

    cavityGain.gain.setValueAtTime(0.0001, startTime);
    cavityGain.gain.exponentialRampToValueAtTime(volume * 0.22, startTime + 0.003);
    cavityGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.42);

    cavity.connect(cavityGain);
    cavityGain.connect(dest);
    cavity.start(startTime);
    cavity.stop(startTime + durationSec * 0.45 + 0.015);
  }

  // Soft wooden mallet transient pop
  playFilteredBurst(ctx, dest, startTime, 0.014, freq * 2.1, 3.0, volume * 0.32, 0.0018);
}

/**
 * Warm rosewood/birch marimba bar: rounded fundamental + warm 2x overtone + gentle felt mallet tap.
 */
function playMarimbaNote(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  volume = 0.11,
  durationSec = 0.3
) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(freq * 3.6, 3200), startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.min(freq * 1.9, 1750), startTime + durationSec * 0.75);
  filter.Q.setValueAtTime(0.65, startTime);

  // Fundamental singing bar
  const fund = ctx.createOscillator();
  const fundGain = ctx.createGain();
  fund.type = 'sine';
  fund.frequency.setValueAtTime(freq, startTime);
  fundGain.gain.setValueAtTime(0.0001, startTime);
  fundGain.gain.exponentialRampToValueAtTime(volume, startTime + 0.005);
  fundGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  // Warm wooden triangle body
  const warmBody = ctx.createOscillator();
  const warmGain = ctx.createGain();
  warmBody.type = 'triangle';
  warmBody.frequency.setValueAtTime(freq, startTime);
  warmGain.gain.setValueAtTime(0.0001, startTime);
  warmGain.gain.exponentialRampToValueAtTime(volume * 0.22, startTime + 0.005);
  warmGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.65);

  fund.connect(fundGain);
  warmBody.connect(warmGain);
  fundGain.connect(filter);
  warmGain.connect(filter);
  filter.connect(dest);

  fund.start(startTime);
  warmBody.start(startTime);
  fund.stop(startTime + durationSec + 0.025);
  warmBody.stop(startTime + durationSec * 0.68 + 0.025);

  // Gentle 2x harmonic bloom
  if (freq * 2 < 3400) {
    const h2 = ctx.createOscillator();
    const h2Gain = ctx.createGain();
    h2.type = 'sine';
    h2.frequency.setValueAtTime(freq * 2, startTime);
    h2Gain.gain.setValueAtTime(0.0001, startTime);
    h2Gain.gain.exponentialRampToValueAtTime(volume * 0.16, startTime + 0.004);
    h2Gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.45);
    h2.connect(h2Gain);
    h2Gain.connect(dest);
    h2.start(startTime);
    h2.stop(startTime + durationSec * 0.48 + 0.02);
  }

  // Subtle authentic marimba 4th harmonic transient (only in warm range)
  const barHarm = freq * 3.98;
  if (barHarm < 3400) {
    const h4 = ctx.createOscillator();
    const h4Gain = ctx.createGain();
    h4.type = 'sine';
    h4.frequency.setValueAtTime(barHarm, startTime);
    h4Gain.gain.setValueAtTime(0.0001, startTime);
    h4Gain.gain.exponentialRampToValueAtTime(volume * 0.045, startTime + 0.0025);
    h4Gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.032);
    h4.connect(h4Gain);
    h4Gain.connect(dest);
    h4.start(startTime);
    h4.stop(startTime + 0.045);
  }

  // Soft yarn/felt mallet tap
  playFilteredBurst(ctx, dest, startTime, 0.015, freq * 1.7, 2.3, volume * 0.22, 0.002);
}

/**
 * Cozy kalimba thumb-piano pluck: gentle fundamental + slightly detuned 2x overtone + soft thumb pluck.
 */
function playKalimbaPluck(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  volume = 0.1,
  durationSec = 0.26
) {
  const fund = ctx.createOscillator();
  const fundGain = ctx.createGain();
  fund.type = 'sine';
  fund.frequency.setValueAtTime(freq, startTime);

  fundGain.gain.setValueAtTime(0.0001, startTime);
  fundGain.gain.exponentialRampToValueAtTime(volume, startTime + 0.006);
  fundGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  fund.connect(fundGain);
  fundGain.connect(dest);
  fund.start(startTime);
  fund.stop(startTime + durationSec + 0.025);

  // Soft 2x singing overtone with natural organic micro-detune (+2 cents)
  if (freq * 2 < 3500) {
    const ov = ctx.createOscillator();
    const ovFilter = ctx.createBiquadFilter();
    const ovGain = ctx.createGain();

    ov.type = 'triangle';
    ov.frequency.setValueAtTime(freq * 2 * 1.0012, startTime);

    ovFilter.type = 'lowpass';
    ovFilter.frequency.setValueAtTime(Math.min(freq * 3.2, 2900), startTime);

    ovGain.gain.setValueAtTime(0.0001, startTime);
    ovGain.gain.exponentialRampToValueAtTime(volume * 0.18, startTime + 0.007);
    ovGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.62);

    ov.connect(ovFilter);
    ovFilter.connect(ovGain);
    ovGain.connect(dest);
    ov.start(startTime);
    ov.stop(startTime + durationSec * 0.66 + 0.02);
  }

  // Tiny soft thumb-on-tine pluck
  playFilteredBurst(ctx, dest, startTime, 0.011, freq * 2.3, 3.4, volume * 0.14, 0.0018);
}

/**
 * Ghibli / Monument Valley nylon concert harp pluck with warm filter bloom.
 */
function playHarpPluck(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  volume = 0.085,
  durationSec = 0.82
) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(freq * 4.2, 3400), startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.min(freq * 1.65, 1450), startTime + durationSec * 0.7);
  filter.Q.setValueAtTime(0.6, startTime);

  const tri = ctx.createOscillator();
  const triGain = ctx.createGain();
  tri.type = 'triangle';
  tri.frequency.setValueAtTime(freq, startTime);
  triGain.gain.setValueAtTime(0.0001, startTime);
  triGain.gain.exponentialRampToValueAtTime(volume * 0.62, startTime + 0.008);
  triGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  const sin = ctx.createOscillator();
  const sinGain = ctx.createGain();
  sin.type = 'sine';
  sin.frequency.setValueAtTime(freq, startTime);
  sinGain.gain.setValueAtTime(0.0001, startTime);
  sinGain.gain.exponentialRampToValueAtTime(volume * 0.56, startTime + 0.01);
  sinGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 1.05);

  tri.connect(triGain);
  sin.connect(sinGain);
  triGain.connect(filter);
  sinGain.connect(filter);
  filter.connect(dest);

  tri.start(startTime);
  sin.start(startTime);
  tri.stop(startTime + durationSec + 0.03);
  sin.stop(startTime + durationSec * 1.05 + 0.03);

  // Shimmering 2x string harmonic
  if (freq * 2 < 3600) {
    const h2 = ctx.createOscillator();
    const h2Gain = ctx.createGain();
    h2.type = 'sine';
    h2.frequency.setValueAtTime(freq * 2, startTime);
    h2Gain.gain.setValueAtTime(0.0001, startTime);
    h2Gain.gain.exponentialRampToValueAtTime(volume * 0.14, startTime + 0.012);
    h2Gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.52);
    h2.connect(h2Gain);
    h2Gain.connect(dest);
    h2.start(startTime);
    h2.stop(startTime + durationSec * 0.55 + 0.025);
  }
}

/**
 * Soft felt-hammer celesta / warm bell sustain (never shrill, dreamy rounded attack).
 */
function playFeltChime(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  volume = 0.06,
  durationSec = 0.85
) {
  const fund = ctx.createOscillator();
  const fundGain = ctx.createGain();
  fund.type = 'sine';
  fund.frequency.setValueAtTime(freq, startTime);

  fundGain.gain.setValueAtTime(0.0001, startTime);
  fundGain.gain.exponentialRampToValueAtTime(volume, startTime + 0.016);
  fundGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  fund.connect(fundGain);
  fundGain.connect(dest);
  fund.start(startTime);
  fund.stop(startTime + durationSec + 0.03);

  // Soft octave halo
  if (freq * 2 <= 3400) {
    const oct = ctx.createOscillator();
    const octGain = ctx.createGain();
    oct.type = 'sine';
    oct.frequency.setValueAtTime(freq * 2, startTime);

    octGain.gain.setValueAtTime(0.0001, startTime);
    octGain.gain.exponentialRampToValueAtTime(volume * 0.16, startTime + 0.018);
    octGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.72);

    oct.connect(octGain);
    octGain.connect(dest);
    oct.start(startTime);
    oct.stop(startTime + durationSec * 0.75 + 0.025);
  }

  // Whisper-quiet 3x celesta shimmer (strictly bounded below 3300 Hz)
  if (freq * 3 <= 3300) {
    const third = ctx.createOscillator();
    const thirdGain = ctx.createGain();
    third.type = 'sine';
    third.frequency.setValueAtTime(freq * 3, startTime);

    thirdGain.gain.setValueAtTime(0.0001, startTime);
    thirdGain.gain.exponentialRampToValueAtTime(volume * 0.04, startTime + 0.02);
    thirdGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.42);

    third.connect(thirdGain);
    thirdGain.connect(dest);
    third.start(startTime);
    third.stop(startTime + durationSec * 0.45 + 0.02);
  }
}

/**
 * Warm muted pizzicato wood/cello tone for friendly, zero-shame gentle nudges.
 */
function playCelloPluck(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  volume = 0.085,
  durationSec = 0.22
) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(freq * 3.1, 760), startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.min(freq * 1.45, 340), startTime + durationSec * 0.85);
  filter.Q.setValueAtTime(0.7, startTime);

  const tri = ctx.createOscillator();
  const triGain = ctx.createGain();
  tri.type = 'triangle';
  tri.frequency.setValueAtTime(freq * 1.025, startTime);
  tri.frequency.exponentialRampToValueAtTime(freq, startTime + 0.032);
  triGain.gain.setValueAtTime(0.0001, startTime);
  triGain.gain.exponentialRampToValueAtTime(volume * 0.65, startTime + 0.012);
  triGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  const sin = ctx.createOscillator();
  const sinGain = ctx.createGain();
  sin.type = 'sine';
  sin.frequency.setValueAtTime(freq, startTime);
  sinGain.gain.setValueAtTime(0.0001, startTime);
  sinGain.gain.exponentialRampToValueAtTime(volume * 0.58, startTime + 0.012);
  sinGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  tri.connect(triGain);
  sin.connect(sinGain);
  triGain.connect(filter);
  sinGain.connect(filter);
  filter.connect(dest);

  tri.start(startTime);
  sin.start(startTime);
  tri.stop(startTime + durationSec + 0.025);
  sin.stop(startTime + durationSec + 0.025);
}

/**
 * Warm breathy woodwind / ocarina songbird note for playful companion greetings.
 */
function playWoodwindChirp(
  ctx: AudioContext,
  dest: AudioNode,
  startFreq: number,
  endFreq: number,
  startTime: number,
  volume = 0.085,
  durationSec = 0.16
) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2200, startTime);
  filter.Q.setValueAtTime(0.6, startTime);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(startFreq, startTime);
  osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + durationSec * 0.68);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.018);
  gain.gain.exponentialRampToValueAtTime(volume * 0.72, startTime + durationSec * 0.62);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  osc.connect(gain);
  gain.connect(filter);

  // Soft breathy 2x woodwind overtone
  if (endFreq * 2 <= 3200) {
    const ov = ctx.createOscillator();
    const ovGain = ctx.createGain();
    ov.type = 'triangle';
    ov.frequency.setValueAtTime(startFreq * 2, startTime);
    ov.frequency.exponentialRampToValueAtTime(endFreq * 2, startTime + durationSec * 0.68);
    ovGain.gain.setValueAtTime(0.0001, startTime);
    ovGain.gain.exponentialRampToValueAtTime(volume * 0.11, startTime + 0.022);
    ovGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.85);
    ov.connect(ovGain);
    ovGain.connect(filter);
    ov.start(startTime);
    ov.stop(startTime + durationSec + 0.02);
  }

  filter.connect(dest);
  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.025);

  // Whisper-soft airy breath onset
  playFilteredBurst(ctx, dest, startTime, 0.036, 1750, 2.0, volume * 0.14, 0.012);
}

/* ============================================================================
 * Exported Tactile Montessori & Musical SFX (100% Backward-Compatible API)
 * ========================================================================== */

/**
 * Warm hollow birch-wood block tap (with tiny natural pitch variation so taps feel handmade).
 */
export function playTap(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const organicJitter = 0.975 + Math.random() * 0.05;
  playWoodBlock(ctx, dest, 455 * organicJitter, ctx.currentTime, 0.09, 0.068);
}

/**
 * Soft kalimba/marimba pluck stepping up a pleasant C-major pentatonic scale.
 */
export function playPop(enabled = true, pitchIndex = 0) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);

  const pentatonic = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
  const freq = pentatonic[Math.abs(pitchIndex) % pentatonic.length];
  const now = ctx.currentTime;

  playKalimbaPluck(ctx, dest, freq, now, 0.105, 0.22);
  playMarimbaNote(ctx, dest, freq, now, 0.042, 0.15);
}

/**
 * Warm major-third marimba bloom (cozy, tactile, zero harsh arcade beep).
 */
export function playSuccess(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  // Warm C4 felt cushion underneath
  playFeltChime(ctx, dest, 261.63, now, 0.042, 0.46);
  // Joyful C5 -> E5 -> G5 marimba bloom
  playMarimbaNote(ctx, dest, 523.25, now, 0.105, 0.28);
  playMarimbaNote(ctx, dest, 659.25, now + 0.085, 0.11, 0.34);
  playMarimbaNote(ctx, dest, 783.99, now + 0.165, 0.105, 0.46);
  playFeltChime(ctx, dest, 783.99, now + 0.17, 0.045, 0.56);
}

/**
 * Ghibli / Monument Valley-inspired shimmering rising harp arpeggio + warm bell sustain.
 * Feels like lighting a real star in the evening sky!
 */
export function playMasteryFanfare(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  // Warm grounding low harp anchor (C4 + G4)
  playHarpPluck(ctx, dest, 261.63, now, 0.075, 1.05);
  playHarpPluck(ctx, dest, 392.0, now + 0.065, 0.065, 1.0);

  // Shimmering rising harp arpeggio: C5 -> E5 -> G5 -> B5 -> D6 -> G6
  const harpNotes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
  harpNotes.forEach((freq, idx) => {
    const start = now + idx * 0.082;
    const vol = Math.max(0.055, 0.088 - idx * 0.005);
    playHarpPluck(ctx, dest, freq, start, vol, 0.85 + idx * 0.08);
  });

  // Luminous warm felt-bell sustain chord as the star blooms
  const bellStart = now + 0.36;
  playFeltChime(ctx, dest, 783.99, bellStart, 0.048, 1.15);
  playFeltChime(ctx, dest, 987.77, bellStart + 0.04, 0.04, 1.18);
  playFeltChime(ctx, dest, 1174.66, bellStart + 0.08, 0.036, 1.22);
  playFeltChime(ctx, dest, 1567.98, bellStart + 0.12, 0.028, 1.28);
}

/**
 * Soft, warm muted wood/cello dip — friendly "hmm, try another" thud, zero buzzer or shame.
 */
export function playGentleNudge(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  // Gentle hollow wood bump + warm whole-step cello sigh (A3 -> G3)
  playWoodBlock(ctx, dest, 220.0, now, 0.045, 0.065);
  playCelloPluck(ctx, dest, 220.0, now, 0.082, 0.19);
  playCelloPluck(ctx, dest, 196.0, now + 0.105, 0.075, 0.25);
}

/**
 * Organic Montessori-style warm hollow birch-wood block tap on a musical scale.
 */
export function playWoodTap(enabled = true, pitchStep = 0) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);

  const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  const baseFreq = scale[Math.abs(pitchStep) % scale.length];
  const now = ctx.currentTime;

  playWoodBlock(ctx, dest, baseFreq, now, 0.105, 0.09);
  playMarimbaNote(ctx, dest, baseFreq, now, 0.032, 0.12);
}

/**
 * Soft ascending nylon harp & felt celesta note for syllable gliding & stepping stones.
 */
export function playGlideNote(enabled = true, stepIndex = 0) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);

  const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0];
  const idx = Math.max(0, Math.min(scale.length - 1, stepIndex));
  const freq = scale[idx];
  const now = ctx.currentTime;

  playHarpPluck(ctx, dest, freq, now, 0.078, 0.42);
  playFeltChime(ctx, dest, freq, now + 0.006, 0.032, 0.36);
}

/**
 * Delicate warm stardust harp/celesta shimmer for semantic word payoffs & star blooms.
 */
export function playSparkle(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  const shimmer = [783.99, 987.77, 1174.66, 1318.51, 1567.98];
  shimmer.forEach((freq, i) => {
    const start = now + i * 0.048;
    const vol = Math.max(0.024, 0.048 - i * 0.005);
    playHarpPluck(ctx, dest, freq, start, vol, 0.36);
    playFeltChime(ctx, dest, freq, start + 0.008, vol * 0.55, 0.42);
  });
}

/**
 * Warm organic wooden hand-drum / djembe thump for syllable drumming.
 */
export function playDrum(enabled = true, beatIndex = 0): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);

  const now = ctx.currentTime;
  const pitchOffsets = [0, 12, 24, 16];
  const offset = pitchOffsets[Math.abs(beatIndex) % pitchOffsets.length];

  // Warm resonant drum skin body through soft lowpass
  const bodyFilter = ctx.createBiquadFilter();
  bodyFilter.type = 'lowpass';
  bodyFilter.frequency.setValueAtTime(420, now);
  bodyFilter.Q.setValueAtTime(0.8, now);

  const bodyOsc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  bodyOsc.type = 'sine';
  bodyOsc.frequency.setValueAtTime(158 + offset, now);
  bodyOsc.frequency.exponentialRampToValueAtTime(74 + offset * 0.4, now + 0.13);

  bodyGain.gain.setValueAtTime(0.0001, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.18, now + 0.008);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

  bodyOsc.connect(bodyGain);
  bodyGain.connect(bodyFilter);
  bodyFilter.connect(dest);
  bodyOsc.start(now);
  bodyOsc.stop(now + 0.22);

  // Soft wooden rim & palm warmth
  playWoodBlock(ctx, dest, 255 + offset * 1.2, now, 0.048, 0.048);
  playFilteredBurst(ctx, dest, now, 0.026, 360 + offset * 3, 1.4, 0.065, 0.003);
}

/**
 * Gentle organic woodcraft snip + warm kalimba droplet for syllable slicing & array splits.
 */
export function playSlice(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  // Soft papery/wooden upward sweep (warmly lowpassed, never harsh laser)
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(920, now);
  filter.frequency.exponentialRampToValueAtTime(1520, now + 0.052);
  filter.Q.setValueAtTime(1.6, now);

  const snipOsc = ctx.createOscillator();
  const snipGain = ctx.createGain();
  snipOsc.type = 'triangle';
  snipOsc.frequency.setValueAtTime(520, now);
  snipOsc.frequency.exponentialRampToValueAtTime(980, now + 0.05);

  snipGain.gain.setValueAtTime(0.0001, now);
  snipGain.gain.exponentialRampToValueAtTime(0.065, now + 0.006);
  snipGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);

  snipOsc.connect(filter);
  filter.connect(snipGain);
  snipGain.connect(dest);
  snipOsc.start(now);
  snipOsc.stop(now + 0.075);

  // Soft wooden breath snip + warm kalimba droplet tail
  playFilteredBurst(ctx, dest, now, 0.025, 1380, 2.2, 0.032, 0.003);
  playKalimbaPluck(ctx, dest, 1046.5, now + 0.022, 0.052, 0.18);
}

/**
 * Magical rising marimba + harp triad shimmer when 10 golden cubes bundle into a 10-rod.
 */
export function playBundleChime(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  // Warm root marimba foundation
  playMarimbaNote(ctx, dest, 261.63, now, 0.065, 0.42);

  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  notes.forEach((freq, i) => {
    const start = now + i * 0.056;
    const vol = Math.max(0.045, 0.078 - i * 0.006);
    playMarimbaNote(ctx, dest, freq, start, vol, 0.34);
    playHarpPluck(ctx, dest, freq, start + 0.01, vol * 0.65, 0.48);
  });
}

/**
 * Playful bouncy wooden marimba-spring hop for frog/rocket skip-jumps.
 */
export function playHop(enabled = true, hopIndex = 0): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);

  const scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
  const baseFreq = scale[Math.abs(hopIndex) % scale.length];
  const now = ctx.currentTime;

  // Warm bouncy upward spring arc through lowpass
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(baseFreq * 3.2, 2400), now);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(baseFreq * 0.8, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, now + 0.065);
  osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.14);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + 0.2);

  // Tactile hollow birch push-off + warm kalimba landing
  playWoodBlock(ctx, dest, baseFreq * 0.9, now, 0.042, 0.05);
  playKalimbaPluck(ctx, dest, baseFreq * 1.5, now + 0.04, 0.032, 0.12);
}

/**
 * Story-like Pentatonic Mastery Combo Phrase:
 * Resonant wooden marimba + soft felt chime chord rising smoothly through a joyful
 * major pentatonic melody (C5, D5, E5, G5, A5, C6, D6, E6) with a warm soft root fifth
 * underneath on streak >= 2 so solving tasks plays a magical melody!
 */
export function playComboSuccess(enabled = true, streak = 1): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
  const safeStreak = Math.floor(Math.max(1, streak));
  const clampedIdx = Math.max(0, Math.min(pentatonic.length - 1, safeStreak - 1));
  const melodyFreq = pentatonic[clampedIdx];

  // Primary resonant wooden marimba note + soft felt chime halo
  playMarimbaNote(ctx, dest, melodyFreq, now, 0.125, 0.38);
  playFeltChime(ctx, dest, melodyFreq, now + 0.008, 0.052, 0.54);

  // Warm soft root fifth underneath (C4 + G4) + rising musical phrase when streak >= 2
  if (safeStreak >= 2) {
    playMarimbaNote(ctx, dest, 261.63, now, 0.052, 0.44); // C4 warm root
    playFeltChime(ctx, dest, 392.0, now + 0.015, 0.044, 0.56); // G4 cozy fifth

    const nextIdx = Math.min(pentatonic.length - 1, clampedIdx + 1);
    const phraseFreq = nextIdx === clampedIdx ? 1567.98 : pentatonic[nextIdx];
    playMarimbaNote(ctx, dest, phraseFreq, now + 0.088, 0.095, 0.42);
    playFeltChime(ctx, dest, phraseFreq, now + 0.095, 0.045, 0.56);

    // Extra harp bloom on glowing streak >= 4
    if (safeStreak >= 4) {
      const bloomFreq = Math.min(1567.98, melodyFreq * 1.5);
      playHarpPluck(ctx, dest, bloomFreq, now + 0.16, 0.055, 0.62);
    }
  }
}

/**
 * Crisp tactile Montessori wooden detent click for the Word Spinner cylinder.
 */
export function playWheelClick(enabled = true, stepIndex = 0): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);

  const now = ctx.currentTime;
  const pitchOffsets = [0, 26, 52, 74, 44, 18];
  const offset = pitchOffsets[Math.abs(stepIndex) % pitchOffsets.length];

  // Tactile hollow birch detent notch
  playWoodBlock(ctx, dest, 540 + offset, now, 0.088, 0.042);
  // Crisp soft wooden rim click
  playFilteredBurst(ctx, dest, now + 0.002, 0.01, 1280 + offset * 2.5, 3.6, 0.04, 0.0015);
}

/**
 * Cozy wooden clockwork whirr-chime for the Rule Machine funnel & gears.
 */
export function playGearTurn(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  // Three soft ascending birch-wood gear clicks
  const gearFreqs = [310, 385, 465];
  gearFreqs.forEach((freq, i) => {
    playWoodBlock(ctx, dest, freq, now + i * 0.052, 0.072, 0.046);
  });

  // Warm wooden marimba + felt chime output bloom as the transformed number appears
  playMarimbaNote(ctx, dest, 659.25, now + 0.155, 0.088, 0.24);
  playMarimbaNote(ctx, dest, 880.0, now + 0.22, 0.095, 0.34);
  playFeltChime(ctx, dest, 880.0, now + 0.225, 0.04, 0.44);
}

/* ============================================================================
 * Interactive Companion Greeting, Domain Chimes & Scandinavian Ambient Lullaby
 * ========================================================================== */

/**
 * Playful, warm 2-note musical bird/woodwind greeting when the child taps their companion
 * (replaces robotic speech greeting with expressive acoustic personality!).
 */
export function playCompanionChirp(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  const motifs: Array<[number, number, number, number]> = [
    // [note1Start, note1End, note2Start, note2End]
    [587.33, 659.25, 783.99, 880.0], // Cheerful upward "hei!" (D5->E5, G5->A5)
    [659.25, 783.99, 880.0, 987.77], // Playful sparkle chirp (E5->G5, A5->B5)
    [523.25, 587.33, 659.25, 783.99], // Cozy warm greeting (C5->D5, E5->G5)
  ];

  const [n1a, n1b, n2a, n2b] = motifs[companionChirpIndex % motifs.length];
  companionChirpIndex = (companionChirpIndex + 1) % motifs.length;

  playWoodwindChirp(ctx, dest, n1a, n1b, now, 0.082, 0.125);
  playWoodwindChirp(ctx, dest, n2a, n2b, now + 0.115, 0.09, 0.185);
  // Subtle warm kalimba heart-tap echo
  playKalimbaPluck(ctx, dest, n2b * 0.5, now + 0.12, 0.036, 0.26);
}

/**
 * Distinct cozy acoustic motif for switching between Reading (ABC), Math (123), and All (✨)
 * worlds — replaces robotic spoken category announcements.
 */
export function playDomainChime(
  enabled = true,
  domain: 'reading' | 'math' | 'all' = 'all'
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = ensureStudioBus(ctx);
  const now = ctx.currentTime;

  if (domain === 'reading') {
    // ABC: Warm storybook nylon harp pluck arpeggio (C4 anchor + C5 -> G5 -> D6)
    playHarpPluck(ctx, dest, 261.63, now, 0.055, 0.65);
    playHarpPluck(ctx, dest, 523.25, now + 0.02, 0.075, 0.58);
    playHarpPluck(ctx, dest, 783.99, now + 0.095, 0.072, 0.64);
    playHarpPluck(ctx, dest, 1174.66, now + 0.17, 0.058, 0.72);
    return;
  }

  if (domain === 'math') {
    // 123: Crisp tactile wooden marimba triad (C5 -> E5 -> G5)
    playWoodBlock(ctx, dest, 392.0, now, 0.042, 0.055);
    playMarimbaNote(ctx, dest, 523.25, now, 0.095, 0.26);
    playMarimbaNote(ctx, dest, 659.25, now + 0.08, 0.098, 0.28);
    playMarimbaNote(ctx, dest, 783.99, now + 0.16, 0.105, 0.38);
    return;
  }

  // All (✨): Magical celesta & harp twilight shimmer
  playFeltChime(ctx, dest, 523.25, now, 0.048, 0.72);
  playFeltChime(ctx, dest, 783.99, now + 0.04, 0.045, 0.76);
  playHarpPluck(ctx, dest, 987.77, now + 0.09, 0.055, 0.68);
  playHarpPluck(ctx, dest, 1174.66, now + 0.155, 0.048, 0.72);
  playFeltChime(ctx, dest, 1567.98, now + 0.22, 0.032, 0.85);
}

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

function clearAmbientTimer() {
  if (ambientTimerId !== null && typeof window !== 'undefined') {
    window.clearTimeout(ambientTimerId);
    ambientTimerId = null;
  }
}

function fadeAmbientBus(ctx: AudioContext, targetGain: number, rampSec: number) {
  const bus = getAmbientBus(ctx);
  const now = ctx.currentTime;
  try {
    bus.gain.cancelScheduledValues(now);
    const current = Math.max(0.0001, bus.gain.value);
    bus.gain.setValueAtTime(current, now);
    bus.gain.linearRampToValueAtTime(targetGain, now + rampSec);
  } catch {
    // ignore
  }
}

function playAmbientPadBreath(ctx: AudioContext, dest: AudioNode, freq: number, startTime: number) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(520, startTime);
  filter.Q.setValueAtTime(0.5, startTime);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  // Ultra-gentle swelling felt pad breath (~0.015 peak, ~3.8s total)
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(0.015, startTime + 1.15);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 3.8);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  osc.start(startTime);
  osc.stop(startTime + 3.9);
}

function playOneAmbientLullabyNote() {
  if (!ambientEnabled || isDocumentHidden()) return;
  if (!audioCtx || audioCtx.state !== 'running') return;

  const ctx = audioCtx;
  const dest = getAmbientBus(ctx);
  const now = ctx.currentTime;

  // Peaceful Scandinavian C-major / Lydian-pentatonic lullaby palette
  const lullabyScale = [
    261.63, // C4
    293.66, // D4
    329.63, // E4
    392.0, // G4
    440.0, // A4
    493.88, // B4
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
  ];

  // Calm stepwise melodic motion so the lullaby feels composed rather than random
  const stepChoices = [-2, -1, 1, 1, 2];
  const delta = stepChoices[Math.floor(Math.random() * stepChoices.length)];
  ambientScaleIdx = Math.max(0, Math.min(lullabyScale.length - 1, ambientScaleIdx + delta));
  if (ambientScaleIdx === 0 || ambientScaleIdx === lullabyScale.length - 1) {
    ambientScaleIdx = ambientScaleIdx === 0 ? 2 : lullabyScale.length - 3;
  }

  const freq = lullabyScale[ambientScaleIdx];
  const voiceVol = 0.026 + Math.random() * 0.007; // Whisper-quiet ~0.03

  if (ambientStepCount % 2 === 0) {
    playKalimbaPluck(ctx, dest, freq, now, voiceVol, 1.35);
  } else {
    playFeltChime(ctx, dest, freq, now, voiceVol * 0.9, 1.65);
  }

  // Occasional gentle fifth echo (~30% of notes)
  if (ambientStepCount % 3 === 1 && ambientScaleIdx + 2 < lullabyScale.length) {
    const harmonyFreq = lullabyScale[ambientScaleIdx + 2];
    playFeltChime(ctx, dest, harmonyFreq, now + 0.42, voiceVol * 0.52, 1.5);
  }

  // Warm low Scandinavian felt-pad breath every 4th note
  if (ambientStepCount % 4 === 0) {
    const padRoots = [130.81, 174.61, 196.0, 164.81]; // C3, F3, G3, E3
    const padFreq = padRoots[Math.floor(ambientStepCount / 4) % padRoots.length];
    playAmbientPadBreath(ctx, dest, padFreq, now);
  }

  ambientStepCount++;
}

function scheduleNextAmbientNote(delayMs?: number) {
  if (typeof window === 'undefined' || !ambientEnabled || isDocumentHidden()) return;
  if (ambientTimerId !== null) return;

  // Sparse, soothing cadence: 2.8s – 4.5s between soft lullaby notes
  const nextDelay = delayMs ?? Math.round(2800 + Math.random() * 1700);
  ambientTimerId = window.setTimeout(() => {
    ambientTimerId = null;
    if (!ambientEnabled || isDocumentHidden()) return;
    playOneAmbientLullabyNote();
    scheduleNextAmbientNote();
  }, nextDelay);
}

function ensureVisibilityListener() {
  if (visibilityListenerAttached || typeof document === 'undefined') return;
  visibilityListenerAttached = true;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearAmbientTimer();
      if (audioCtx && ambientBusGain) {
        fadeAmbientBus(audioCtx, 0, 0.12);
      }
    } else if (ambientEnabled && audioCtx) {
      const ctxRef = audioCtx;
      if (ctxRef.state === 'running') {
        fadeAmbientBus(ctxRef, 1.0, 0.45);
        scheduleNextAmbientNote(1100);
      } else if (ctxRef.state === 'suspended') {
        ctxRef
          .resume()
          .then(() => {
            if (ambientEnabled && !isDocumentHidden() && ctxRef.state === 'running') {
              fadeAmbientBus(ctxRef, 1.0, 0.45);
              scheduleNextAmbientNote(1100);
            }
          })
          .catch(() => {});
      }
    }
  });
}

/**
 * Enables or disables the sparse, whisper-quiet Scandinavian kalimba & felt-pad generative lullaby.
 * - Volume ~0.03, one gentle note every 2.8–4.5s, zero distraction.
 * - Automatically pauses on document.hidden and stops cleanly with zero dangling timers when disabled.
 */
export function setAmbientMusicEnabled(enabled: boolean): void {
  ambientEnabled = enabled;
  if (typeof window === 'undefined') return;

  ensureVisibilityListener();

  if (!enabled) {
    clearAmbientTimer();
    if (audioCtx && ambientBusGain) {
      fadeAmbientBus(audioCtx, 0, 0.15);
    }
    return;
  }

  if (isDocumentHidden()) return;

  // If audio context is already unlocked & running, fade in and start calmly right away;
  // otherwise unlockAudio() will start it seamlessly after the first user gesture.
  if (audioCtx && audioCtx.state === 'running') {
    fadeAmbientBus(audioCtx, 1.0, 0.45);
    scheduleNextAmbientNote(950);
  }
}

/* ============================================================================
 * 0ms Offline-First Finnish Voice Engine (Touch-to-Hear Phonics & Words)
 * ========================================================================== */

export function stopSpeaking() {
  speechGeneration++;
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  if (activeSource) {
    try {
      activeSource.stop();
      activeSource.disconnect();
    } catch {
      // ignore
    }
    activeSource = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

async function fetchDecodedAudio(
  text: string,
  voice: FinnishVoiceId,
  signal?: AbortSignal,
  allowLiveApi = true
): Promise<AudioBuffer | null> {
  await ensureManifestLoaded();

  const clean = text.trim();
  // Always use pre-baked studio MP3 whenever available (0ms, 100% offline!)
  const bakedUrl = bakedManifest[clean];
  const key = bakedUrl ? `baked|${bakedUrl}` : `${voice}|${clean}`;

  const cached = bufferCache.get(key);
  if (cached) return cached;

  const existing = inflightFetches.get(key);
  if (existing) return existing;

  const ctx = getAudioContext();
  if (!ctx) return null;

  // If not pre-baked and prefetch doesn't want to hammer live API, skip
  if (!bakedUrl && !allowLiveApi) return null;

  const url = bakedUrl
    ? resolvePublicUrl(bakedUrl)
    : `/api/tts?voice=${encodeURIComponent(voice)}&text=${encodeURIComponent(clean)}`;

  const promise = (async () => {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) return null;
      const arrayBuf = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      if (bufferCache.size > 350) {
        const firstKey = bufferCache.keys().next().value;
        if (firstKey) bufferCache.delete(firstKey);
      }
      bufferCache.set(key, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      inflightFetches.delete(key);
    }
  })();

  inflightFetches.set(key, promise);
  return promise;
}

/**
 * Pre-decodes bundled MP3s into RAM immediately (0ms!) and gently prefetches
 * at most 2 unbaked phrases from live API so we never trigger rate limits.
 */
export function prefetchSpeech(texts: Array<string | undefined>, enabled = true) {
  if (!enabled || typeof window === 'undefined') return;
  const voice = getSelectedVoice();
  const unique = Array.from(
    new Set(texts.map((t) => t?.trim()).filter((t): t is string => Boolean(t)))
  );

  void ensureManifestLoaded().then(() => {
    let liveCount = 0;
    for (const t of unique) {
      const hasBaked = Boolean(bakedManifest[t]);
      if (hasBaked) {
        void fetchDecodedAudio(t, voice, undefined, false);
      } else if (liveCount < 2) {
        liveCount++;
        void fetchDecodedAudio(t, voice, undefined, true);
      }
    }
  });
}

function fallbackWebSpeech(text: string, rate = 0.9, onEnded?: () => void) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnded?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const fi =
      voices.find((v) => v.lang.toLowerCase().startsWith('fi') && /satu|enhanced|premium/i.test(v.name)) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('fi'));
    if (fi) utter.voice = fi;
    utter.lang = 'fi-FI';
    utter.rate = rate;
    utter.pitch = 1.03;
    if (onEnded) {
      utter.onend = onEnded;
      utter.onerror = onEnded;
    }
    window.speechSynthesis.speak(utter);
  } catch {
    onEnded?.();
  }
}

function startBufferNow(
  ctx: AudioContext,
  buffer: AudioBuffer,
  onEnded?: () => void
) {
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  activeSource = src;
  src.onended = () => {
    if (activeSource === src) activeSource = null;
    onEnded?.();
  };
  src.start(0);
}

function getCachedBufferSync(text: string, voice: FinnishVoiceId): AudioBuffer | undefined {
  const clean = text.trim();
  const bakedUrl = bakedManifest[clean];
  const key = bakedUrl ? `baked|${bakedUrl}` : `${voice}|${clean}`;
  return bufferCache.get(key);
}

export function speakText(
  text: string,
  enabled = true,
  rate = 0.9,
  onEnded?: () => void
) {
  if (!enabled || !text.trim() || typeof window === 'undefined') {
    onEnded?.();
    return;
  }

  stopSpeaking();
  const gen = speechGeneration;
  const voice = getSelectedVoice();
  const clean = text.trim();
  const ctx = getAudioContext();

  if (!ctx) {
    fallbackWebSpeech(clean, rate, onEnded);
    return;
  }

  const cached = getCachedBufferSync(clean, voice);
  if (cached) {
    startBufferNow(ctx, cached, onEnded);
    return;
  }

  const controller = new AbortController();
  activeAbort = controller;

  void fetchDecodedAudio(clean, voice, controller.signal, true).then((buffer) => {
    if (gen !== speechGeneration) return;
    if (!buffer) {
      fallbackWebSpeech(clean, rate, onEnded);
      return;
    }
    startBufferNow(ctx, buffer, onEnded);
  });
}

export function speakSequence(
  texts: string[],
  enabled = true,
  onEnded?: () => void
) {
  const cleaned = texts.map((t) => t.trim()).filter(Boolean);
  if (!enabled || cleaned.length === 0 || typeof window === 'undefined') {
    onEnded?.();
    return;
  }

  stopSpeaking();
  const gen = speechGeneration;
  const voice = getSelectedVoice();
  const ctx = getAudioContext();

  if (!ctx) {
    fallbackWebSpeech(cleaned.join(' '), 0.9, onEnded);
    return;
  }

  const controller = new AbortController();
  activeAbort = controller;

  const promises = cleaned.map((t) => {
    const sync = getCachedBufferSync(t, voice);
    return sync ? Promise.resolve(sync) : fetchDecodedAudio(t, voice, controller.signal, true);
  });

  const playIdx = (i: number) => {
    if (gen !== speechGeneration) return;
    if (i >= cleaned.length) {
      onEnded?.();
      return;
    }
    const sync = getCachedBufferSync(cleaned[i], voice);
    if (sync) {
      startBufferNow(ctx, sync, () => playIdx(i + 1));
      return;
    }
    void promises[i].then((buf) => {
      if (gen !== speechGeneration) return;
      if (!buf) {
        playIdx(i + 1);
        return;
      }
      startBufferNow(ctx, buf, () => playIdx(i + 1));
    });
  };

  playIdx(0);
}
