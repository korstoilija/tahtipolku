/**
 * Minimal, Whisper-Soft Tactile Audio + 0ms Offline-First Finnish Touch-to-Hear Phonics
 *
 * Philosophy (Dieter Rams / Pok Pok):
 * - Zero background music loops, zero loud arpeggios, zero harsh high frequencies.
 * - All UI/math feedback is an ultra-soft, lowpassed (<1100 Hz) wooden/felt micro-sound
 *   that feels felt rather than heard.
 * - Pre-baked Finnish MP3s (/audio/manifest.json) are used ONLY for touch-to-hear
 *   reading syllables/words.
 */

export type FinnishVoiceId = 'Aoede' | 'Leda' | 'Kore' | 'Puck';

const VOICE_STORAGE_KEY = 'tahtipolku_voice_v1';

let audioCtx: AudioContext | null = null;
let masterBusGain: GainNode | null = null;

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

function ensureWarmBus(ctx: AudioContext): GainNode {
  if (masterBusGain && masterBusGain.context === ctx) {
    return masterBusGain;
  }
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(1100, ctx.currentTime);
  lowpass.Q.setValueAtTime(0.5, ctx.currentTime);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.42, ctx.currentTime);

  master.connect(lowpass);
  lowpass.connect(ctx.destination);
  masterBusGain = master;
  return master;
}

export function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    ensureWarmBus(ctx);
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // ignore
  }
}

/**
 * Single ultra-soft muted sine tone — never loud, never harsh, never screechy.
 */
function softTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  volume: number,
  endFreq?: number
) {
  const dest = ensureWarmBus(ctx);
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + durationSec * 0.7);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

/* ============================================================================
 * Quiet, Unobtrusive Tactile Micro-Sounds (All <= 587 Hz, Whisper-Soft)
 * ========================================================================== */

export function playTap(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  softTone(ctx, 290, 0, 0.045, 0.055, 220);
}

export function playWoodTap(enabled = true, pitchStep = 0) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [261.63, 293.66, 329.63, 392.0, 440.0];
  const f = notes[Math.abs(pitchStep) % notes.length];
  softTone(ctx, f, 0, 0.06, 0.06, f * 0.92);
}

export function playPop(enabled = true, pitchStep = 0) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [293.66, 329.63, 392.0, 440.0, 493.88, 523.25];
  const f = notes[Math.abs(pitchStep) % notes.length];
  softTone(ctx, f, 0, 0.08, 0.065);
}

export function playSuccess(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  softTone(ctx, 329.63, 0, 0.14, 0.075);
  softTone(ctx, 440.0, 0.08, 0.22, 0.08);
}

export function playComboSuccess(enabled = true, streak = 1): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const scale = [329.63, 392.0, 440.0, 493.88, 523.25, 587.33];
  const idx = Math.min(scale.length - 1, Math.max(0, Math.floor(streak) - 1));
  const f = scale[idx];
  softTone(ctx, f * 0.75, 0, 0.16, 0.055);
  softTone(ctx, f, 0.065, 0.24, 0.08);
}

export function playMasteryFanfare(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  softTone(ctx, 261.63, 0, 0.26, 0.075);
  softTone(ctx, 329.63, 0.09, 0.3, 0.08);
  softTone(ctx, 392.0, 0.18, 0.42, 0.085);
}

export function playGentleNudge(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  softTone(ctx, 196.0, 0, 0.09, 0.055, 164.81);
}

export function playGlideNote(enabled = true, stepIndex = 0) {
  playPop(enabled, stepIndex);
}

export function playSparkle(enabled = true) {
  playSuccess(enabled);
}

export function playDrum(enabled = true, beatIndex = 0): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const base = 138 + (Math.abs(beatIndex) % 4) * 10;
  softTone(ctx, base, 0, 0.12, 0.11, 76);
}

export function playSlice(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  softTone(ctx, 360, 0, 0.055, 0.06, 480);
}

export function playBundleChime(enabled = true): void {
  playMasteryFanfare(enabled);
}

export function playHop(enabled = true, hopIndex = 0): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [261.63, 293.66, 329.63, 392.0, 440.0];
  const f = notes[Math.abs(hopIndex) % notes.length];
  softTone(ctx, f * 0.85, 0, 0.11, 0.07, f * 1.05);
}

export function playWheelClick(enabled = true, stepIndex = 0): void {
  playWoodTap(enabled, stepIndex);
}

export function playGearTurn(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  softTone(ctx, 240, 0, 0.05, 0.05);
  softTone(ctx, 300, 0.07, 0.05, 0.05);
  softTone(ctx, 392, 0.15, 0.16, 0.065);
}

export function playCompanionChirp(enabled = true): void {
  playWoodTap(enabled, 2);
}

export function playDomainChime(
  enabled = true,
  _domain: 'reading' | 'math' | 'all' = 'all'
): void {
  playTap(enabled);
}

export function setAmbientMusicEnabled(_enabled: boolean): void {
  // Intentionally silent — no background oscillator loops!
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
  const bakedUrl = bakedManifest[clean];
  const key = bakedUrl ? `baked|${bakedUrl}` : `${voice}|${clean}`;

  const cached = bufferCache.get(key);
  if (cached) return cached;

  const existing = inflightFetches.get(key);
  if (existing) return existing;

  const ctx = getAudioContext();
  if (!ctx) return null;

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
