import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import type { IncomingMessage, ServerResponse } from 'node:http';

const execFileAsync = promisify(execFile);
const CACHE_DIR = path.resolve(process.cwd(), '.tts-cache');
const inFlight = new Map<string, Promise<Buffer>>();

async function synthGoogleFinnishMp3(text: string): Promise<Buffer> {
  const clean = text.trim().slice(0, 200);
  const url =
    'https://translate.google.com/translate_tts?ie=UTF-8&tl=fi&client=tw-ob&q=' +
    encodeURIComponent(clean);

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    },
  });

  if (!res.ok) {
    throw new Error(`Finnish TTS HTTP ${res.status}`);
  }

  const rawMp3 = Buffer.from(await res.arrayBuffer());
  if (rawMp3.length < 300) {
    throw new Error('Empty audio payload');
  }

  // Trim leading & trailing silence so playback starts instantaneously on tap!
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const tmpIn = path.join(CACHE_DIR, `tmp-in-${Math.random().toString(36).slice(2)}.mp3`);
  const tmpOut = path.join(CACHE_DIR, `tmp-out-${Math.random().toString(36).slice(2)}.mp3`);
  try {
    await fs.writeFile(tmpIn, rawMp3);
    await execFileAsync('ffmpeg', [
      '-y',
      '-loglevel', 'error',
      '-i', tmpIn,
      '-af', 'silenceremove=start_periods=1:start_duration=0:start_threshold=-40dB:detection=peak,areverse,silenceremove=start_periods=1:start_duration=0:start_threshold=-40dB:detection=peak,areverse',
      '-codec:a', 'libmp3lame',
      '-b:a', '48k',
      tmpOut,
    ]);
    return await fs.readFile(tmpOut);
  } catch {
    return rawMp3;
  } finally {
    await fs.unlink(tmpIn).catch(() => {});
    await fs.unlink(tmpOut).catch(() => {});
  }
}

export function createTtsMiddleware() {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url || !req.url.startsWith('/api/tts')) {
      return next();
    }

    try {
      const parsed = new URL(req.url, 'http://localhost');
      const text = (parsed.searchParams.get('text') ?? '').trim();

      if (!text) {
        res.statusCode = 400;
        res.end('Missing text');
        return;
      }

      const hash = crypto
        .createHash('sha256')
        .update(`gfi-v1|${text}`)
        .digest('hex')
        .slice(0, 24);
      const cachePath = path.join(CACHE_DIR, `${hash}.mp3`);

      let mp3Buffer: Buffer | null = null;
      try {
        mp3Buffer = await fs.readFile(cachePath);
      } catch {
        // Cache miss
      }

      if (!mp3Buffer) {
        let pending = inFlight.get(hash);
        if (!pending) {
          pending = synthGoogleFinnishMp3(text)
            .then(async (buf) => {
              await fs.mkdir(CACHE_DIR, { recursive: true });
              await fs.writeFile(cachePath, buf);
              return buf;
            })
            .finally(() => {
              inFlight.delete(hash);
            });
          inFlight.set(hash, pending);
        }
        mp3Buffer = await pending;
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(mp3Buffer.length));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.end(mp3Buffer);
    } catch (err) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'TTS failed' }));
    }
  };
}
