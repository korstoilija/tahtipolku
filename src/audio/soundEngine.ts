/**
 * 0ms Offline-First Finnish Voice Engine:
 * 1. Checks pre-baked studio MP3 bundle (/audio/manifest.json) -> works 100% offline on iPad!
 * 2. Falls back to live Gemini Neural /api/tts if dev server is running (throttled cleanly).
 * 3. Falls back to browser fi-FI Web Speech only if completely uncached & offline.
 *
 * Plays via Web Audio API (AudioBufferSourceNode) with synchronous RAM cache hits (true 0ms!).
 */

export type FinnishVoiceId = 'Aoede' | 'Leda' | 'Kore' | 'Puck';

const VOICE_STORAGE_KEY = 'tahtipolku_voice_v1';

let audioCtx: AudioContext | null = null;
let activeSource: AudioBufferSourceNode | null = null;
let activeAbort: AbortController | null = null;
let speechGeneration = 0;

let bakedManifest: Record<string, string> = {};
let manifestLoadedPromise: Promise<void> | null = null;

const bufferCache = new Map<string, AudioBuffer>();
const inflightFetches = new Map<string, Promise<AudioBuffer | null>>();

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
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // ignore
  }
}

function playTone(
  freq: number,
  durationSec: number,
  startOffsetSec = 0,
  volume = 0.12,
  type: OscillatorType = 'sine'
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTap(enabled = true) {
  if (!enabled) return;
  playTone(500, 0.06, 0, 0.07, 'triangle');
}

export function playPop(enabled = true, pitchIndex = 0) {
  if (!enabled) return;
  const scale = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0];
  const freq = scale[Math.abs(pitchIndex) % scale.length];
  playTone(freq, 0.14, 0, 0.1, 'sine');
}

export function playSuccess(enabled = true) {
  if (!enabled) return;
  playTone(523.25, 0.18, 0, 0.11, 'sine');
  playTone(659.25, 0.22, 0.09, 0.11, 'sine');
  playTone(783.99, 0.34, 0.18, 0.12, 'triangle');
}

export function playMasteryFanfare(enabled = true) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, 0.42, idx * 0.1, 0.12, 'triangle');
  });
}

export function playGentleNudge(enabled = true) {
  if (!enabled) return;
  playTone(280, 0.16, 0, 0.08, 'sine');
  playTone(245, 0.22, 0.11, 0.07, 'sine');
}

/**
 * Organic Montessori-style warm wooden block / marimba tap.
 */
export function playWoodTap(enabled = true, pitchStep = 0) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const scale = [329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
  const baseFreq = scale[Math.abs(pitchStep) % scale.length];
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseFreq * 1.18, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.018);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}

/**
 * Soft ascending harp/celesta note for syllable gliding & stepping stones.
 */
export function playGlideNote(enabled = true, stepIndex = 0) {
  if (!enabled) return;
  const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0];
  const idx = Math.max(0, Math.min(scale.length - 1, stepIndex));
  const freq = scale[idx];
  playTone(freq, 0.24, 0, 0.09, 'sine');
  playTone(freq * 2, 0.16, 0.005, 0.03, 'triangle');
}

/**
 * Delicate stardust shimmer arpeggio for semantic word payoffs & star blooms.
 */
export function playSparkle(enabled = true) {
  if (!enabled) return;
  const shimmer = [783.99, 1046.5, 1318.51, 1567.98];
  shimmer.forEach((freq, i) => {
    playTone(freq, 0.26, i * 0.045, 0.055 - i * 0.006, 'sine');
  });
}

/**
 * Warm low-mid percussive tom/drum thump for syllable drumming.
 */
export function playDrum(enabled = true, beatIndex = 0): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const pitchOffsets = [0, 14, 28, 18];
  const offset = pitchOffsets[Math.abs(beatIndex) % pitchOffsets.length];

  // Warm resonant drum body
  const bodyOsc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  bodyOsc.type = 'sine';
  bodyOsc.frequency.setValueAtTime(165 + offset, now);
  bodyOsc.frequency.exponentialRampToValueAtTime(78 + offset * 0.45, now + 0.13);

  bodyGain.gain.setValueAtTime(0.0001, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.18, now + 0.008);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

  bodyOsc.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  bodyOsc.start(now);
  bodyOsc.stop(now + 0.19);

  // Soft wooden rim/skin attack
  const skinOsc = ctx.createOscillator();
  const skinGain = ctx.createGain();
  skinOsc.type = 'triangle';
  skinOsc.frequency.setValueAtTime(320 + offset * 1.4, now);
  skinOsc.frequency.exponentialRampToValueAtTime(150 + offset * 0.6, now + 0.04);

  skinGain.gain.setValueAtTime(0.0001, now);
  skinGain.gain.exponentialRampToValueAtTime(0.06, now + 0.004);
  skinGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

  skinOsc.connect(skinGain);
  skinGain.connect(ctx.destination);
  skinOsc.start(now);
  skinOsc.stop(now + 0.06);
}

/**
 * Crisp, gentle snip/chime for syllable slicing & laser array splits.
 */
export function playSlice(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Quick delicate upward snip
  const snipOsc = ctx.createOscillator();
  const snipGain = ctx.createGain();
  snipOsc.type = 'triangle';
  snipOsc.frequency.setValueAtTime(840, now);
  snipOsc.frequency.exponentialRampToValueAtTime(1420, now + 0.055);

  snipGain.gain.setValueAtTime(0.0001, now);
  snipGain.gain.exponentialRampToValueAtTime(0.075, now + 0.006);
  snipGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

  snipOsc.connect(snipGain);
  snipGain.connect(ctx.destination);
  snipOsc.start(now);
  snipOsc.stop(now + 0.08);

  // Soft crystal tail chime
  playTone(1318.51, 0.14, 0.025, 0.055, 'sine');
}

/**
 * Magical rising triad shimmer when 10 gold cubes bundle into a 10-rod.
 */
export function playBundleChime(enabled = true): void {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  notes.forEach((freq, i) => {
    const start = i * 0.055;
    playTone(freq, 0.32, start, 0.085 - i * 0.007, 'sine');
    playTone(freq * 1.5, 0.18, start + 0.01, 0.024, 'triangle');
  });
}

/**
 * Playful rising boing/marimba hop for frog/rocket skip-jump.
 */
export function playHop(enabled = true, hopIndex = 0): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
  const baseFreq = scale[Math.abs(hopIndex) % scale.length];
  const now = ctx.currentTime;

  // Bouncy upward spring pitch envelope
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(baseFreq * 0.78, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.16, now + 0.065);
  osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.14);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.19);

  // Subtle marimba woody pop overtone
  playTone(baseFreq * 2, 0.075, 0.005, 0.035, 'triangle');
}

/**
 * Pentatonic Mastery Combo Chime:
 * Steps smoothly up a C-major pentatonic scale (C5, D5, E5, G5, A5, C6, D6, E6)
 * with warm marimba/bell harmonics so rhythmic mastery feels like playing a magical instrument.
 */
export function playComboSuccess(enabled = true, streak = 1): void {
  if (!enabled) return;
  const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
  const clampedIdx = Math.max(0, Math.min(pentatonic.length - 1, Math.floor(Math.max(1, streak)) - 1));
  const rootFreq = pentatonic[clampedIdx];

  // Warm marimba fundamental
  playTone(rootFreq, 0.28, 0, 0.125, 'sine');
  // Delicate woody bell overtone
  playTone(rootFreq * 2, 0.19, 0.012, 0.045, 'triangle');

  // Rising harmonic sparkle when combo grows (streak >= 2)
  if (streak >= 2) {
    const nextIdx = Math.min(pentatonic.length - 1, clampedIdx + 1);
    const shimmerFreq = nextIdx === clampedIdx ? rootFreq * 1.5 : pentatonic[nextIdx];
    playTone(shimmerFreq, 0.32, 0.075, 0.085, 'sine');
    if (streak >= 4) {
      playTone(rootFreq * 2, 0.34, 0.14, 0.055, 'sine');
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

  const now = ctx.currentTime;
  const pitchOffsets = [0, 32, 64, 96, 56, 24];
  const offset = pitchOffsets[Math.abs(stepIndex) % pitchOffsets.length];

  // Tactile wooden detent knock
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(760 + offset, now);
  osc.frequency.exponentialRampToValueAtTime(240 + offset * 0.4, now + 0.022);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.04);

  // Subtle crisp wooden rim ping
  playTone(1180 + offset * 1.5, 0.025, 0.002, 0.035, 'sine');
}

/**
 * Playful mechanical whirr-chime for the Rule Machine funnel & gears.
 */
export function playGearTurn(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Three soft ascending mechanical gear ticks
  const gearFreqs = [340, 420, 510];
  gearFreqs.forEach((freq, i) => {
    const t = now + i * 0.048;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.15, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.82, t + 0.034);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.075, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  });

  // Playful output chime as the transformed number pops out
  playTone(659.25, 0.16, 0.145, 0.075, 'sine');
  playTone(880.0, 0.24, 0.205, 0.085, 'triangle');
}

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
