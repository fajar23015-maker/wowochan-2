import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { unpackFallbackExportPayload } from './src/export/exportConfig.ts';
import {
  computeElevenLabsVoiceSettings,
  getElevenLabsVoiceId,
  normalizeSpeakerRole,
  normalizeTtsProvider,
  normalizeVoiceName,
  resolveProviderOrder,
  type GeminiVoiceName,
  type ProviderAvailability,
  type ResolvedTtsProvider,
  type SpeakerRoleId,
  type TtsProvider,
} from './src/audio/ttsConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function isFfmpegAvailable(): Promise<boolean> {
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

interface CachedTtsEntry {
  audioBase64: string;
  mimeType: string;
  provider: ResolvedTtsProvider;
}

const ttsCache = new Map<string, CachedTtsEntry>();
const inFlightTts = new Map<string, Promise<CachedTtsEntry>>();

function readEnvSecret(name: string): string {
  const raw = process.env[name];
  if (!raw) return '';
  return raw.trim().replace(/^["']|["']$/g, '');
}

function getProviderAvailability(): ProviderAvailability {
  return {
    elevenlabs: Boolean(readEnvSecret('ELEVENLABS_API_KEY')),
    gemini: Boolean(readEnvSecret('GEMINI_API_KEY')),
  };
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = readEnvSecret('GEMINI_API_KEY');
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateGeminiTts(
  text: string,
  style: string,
  voiceName: GeminiVoiceName
): Promise<CachedTtsEntry> {
  const ai = createGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: {
              style,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName,
          },
        },
      },
    },
  });

  const part = response.candidates?.[0]?.content?.parts?.[0];
  const base64Audio = part?.inlineData?.data;
  const mimeType = part?.inlineData?.mimeType || 'audio/wav';

  if (!base64Audio) {
    throw new Error('EMPTY_AUDIO_RESPONSE');
  }

  return {
    audioBase64: base64Audio,
    mimeType,
    provider: 'gemini',
  };
}

async function generateElevenLabsTts(
  text: string,
  style: string,
  voiceName: GeminiVoiceName,
  speakerRole?: SpeakerRoleId | null
): Promise<CachedTtsEntry> {
  const apiKey = readEnvSecret('ELEVENLABS_API_KEY');
  if (!apiKey) {
    throw new Error('MISSING_ELEVENLABS_API_KEY');
  }

  const voiceId = getElevenLabsVoiceId(
    voiceName,
    readEnvSecret('ELEVENLABS_VOICE_ID'),
    speakerRole
  );
  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: computeElevenLabsVoiceSettings(style),
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.name + ' ' + err.message : String(err);
    if (msg.includes('TimeoutError') || msg.includes('AbortError')) {
      throw new Error('ELEVENLABS_TIMEOUT');
    }
    throw new Error('ELEVENLABS_NETWORK_ERROR');
  }

  if (!response.ok) {
    let detailStatus = '';
    try {
      const errJson = (await response.json()) as {
        detail?: { status?: string; message?: string } | string;
      };
      if (typeof errJson.detail === 'object' && errJson.detail?.status) {
        detailStatus = errJson.detail.status;
      }
    } catch {
      // Ignore non-JSON error body
    }

    if (
      response.status === 401 ||
      response.status === 403 ||
      detailStatus === 'invalid_api_key'
    ) {
      throw new Error('ELEVENLABS_AUTH_ERROR');
    }
    if (
      response.status === 402 ||
      response.status === 429 ||
      detailStatus === 'quota_exceeded'
    ) {
      throw new Error('ELEVENLABS_RATE_LIMITED');
    }
    if (response.status === 404 || detailStatus === 'voice_not_found') {
      throw new Error('ELEVENLABS_VOICE_NOT_FOUND');
    }
    throw new Error(`ELEVENLABS_UPSTREAM_ERROR_${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  if (!arrayBuffer.byteLength) {
    throw new Error('EMPTY_AUDIO_RESPONSE');
  }

  return {
    audioBase64: Buffer.from(arrayBuffer).toString('base64'),
    mimeType: 'audio/mpeg',
    provider: 'elevenlabs',
  };
}

async function generateWithProviderOrder(
  order: ResolvedTtsProvider[],
  text: string,
  style: string,
  voiceName: GeminiVoiceName,
  speakerRole?: SpeakerRoleId | null
): Promise<CachedTtsEntry> {
  let lastError: unknown;
  for (const provider of order) {
    try {
      if (provider === 'elevenlabs') {
        return await generateElevenLabsTts(text, style, voiceName, speakerRole);
      }
      return await generateGeminiTts(text, style, voiceName);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('TTS_GENERATION_FAILED');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/tts/status', (_req, res) => {
    const availability = getProviderAvailability();
    const order = resolveProviderOrder('auto', availability);
    res.json({
      elevenlabs: availability.elevenlabs,
      gemini: availability.gemini,
      defaultProvider: order[0] ?? null,
    });
  });

  app.post('/api/tts', async (req, res) => {
    const body = req.body as
      | {
          cueId?: unknown;
          text?: unknown;
          style?: unknown;
          voiceName?: unknown;
          provider?: unknown;
          speakerRole?: unknown;
        }
      | undefined;

    const cueId = typeof body?.cueId === 'string' ? body.cueId.trim().slice(0, 80) : '';
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const style =
      typeof body?.style === 'string' && body.style.trim()
        ? body.style.trim().slice(0, 240)
        : 'Authoritative Indonesian male emergency broadcast announcer, clear, steady, and urgent Bahasa Indonesia';
    const voiceName = normalizeVoiceName(body?.voiceName);
    const speakerRole = normalizeSpeakerRole(body?.speakerRole);
    const requestedProvider: TtsProvider = normalizeTtsProvider(body?.provider);

    if (!cueId || !text || text.length > 800) {
      res.status(400).json({
        error: 'Permintaan narasi tidak valid.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const availability = getProviderAvailability();
    const providerOrder = resolveProviderOrder(requestedProvider, availability);

    if (providerOrder.length === 0) {
      const missingMsg =
        requestedProvider === 'elevenlabs'
          ? 'ELEVENLABS_API_KEY belum terkonfigurasi di Secrets server (Settings → Secrets).'
          : requestedProvider === 'gemini'
            ? 'GEMINI_API_KEY belum terkonfigurasi di Secrets server (Settings → Secrets).'
            : 'ELEVENLABS_API_KEY atau GEMINI_API_KEY belum terkonfigurasi di Secrets server (Settings → Secrets).';
      res.status(503).json({
        error: missingMsg,
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const cacheKey = `${cueId}::${requestedProvider}::${speakerRole ?? 'custom'}::${voiceName}::${style}::${text}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        voiceName,
        provider: cached.provider,
        cached: true,
      });
      return;
    }

    try {
      let pending = inFlightTts.get(cacheKey);
      if (!pending) {
        pending = generateWithProviderOrder(providerOrder, text, style, voiceName, speakerRole);
        inFlightTts.set(cacheKey, pending);
      }

      const result = await pending;
      ttsCache.set(cacheKey, result);
      inFlightTts.delete(cacheKey);

      res.json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        voiceName,
        provider: result.provider,
        cached: false,
      });
    } catch (err: unknown) {
      inFlightTts.delete(cacheKey);
      const message = err instanceof Error ? err.message : String(err);

      if (message.includes('MISSING_ELEVENLABS_API_KEY') || message.includes('MISSING_GEMINI_API_KEY')) {
        res.status(503).json({
          error: 'Kunci API suara belum terkonfigurasi di Secrets server.',
          code: 'MISSING_API_KEY',
        });
        return;
      }

      if (message.includes('ELEVENLABS_TIMEOUT')) {
        res.status(504).json({
          error: 'Koneksi ke server ElevenLabs timeout. Silakan coba lagi.',
          code: 'UPSTREAM_TIMEOUT',
        });
        return;
      }

      if (message.includes('ELEVENLABS_VOICE_NOT_FOUND')) {
        res.status(400).json({
          error: 'ID suara ElevenLabs tidak ditemukan. Periksa ELEVENLABS_VOICE_ID.',
          code: 'VOICE_NOT_FOUND',
        });
        return;
      }

      if (
        message.includes('429') ||
        message.includes('RESOURCE_EXHAUSTED') ||
        message.includes('RATE_LIMITED')
      ) {
        res.status(429).json({
          error: 'Kuota layanan suara AI sedang penuh. Menggunakan subtitle tersinkron.',
          code: 'RATE_LIMITED',
        });
        return;
      }

      if (
        message.includes('AUTH_ERROR') ||
        message.includes('403') ||
        message.includes('401') ||
        message.includes('API_KEY')
      ) {
        res.status(403).json({
          error: 'Kunci API suara (ElevenLabs/Gemini) tidak valid atau belum memiliki izin.',
          code: 'AUTH_ERROR',
        });
        return;
      }

      res.status(502).json({
        error: 'Gagal terhubung ke layanan suara AI (ElevenLabs/Gemini).',
        code: 'UPSTREAM_ERROR',
      });
    }
  });

  app.get('/api/export-mp4/status', async (_req, res) => {
    const ffmpegAvailable = await isFfmpegAvailable();
    res.json({ ffmpegAvailable });
  });

  app.post(
    '/api/export-mp4',
    express.raw({ type: 'application/octet-stream', limit: '200mb' }),
    async (req, res) => {
      if (!(req.body instanceof Buffer) || req.body.byteLength < 8) {
        res.status(400).json({ error: 'Data video tidak valid.' });
        return;
      }

      let unpacked: { videoBytes: Uint8Array; wavBytes: Uint8Array | null };
      try {
        unpacked = unpackFallbackExportPayload(new Uint8Array(req.body));
      } catch {
        res.status(400).json({ error: 'Format paket video/audio tidak valid.' });
        return;
      }

      const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'tsunami-mp4-'));
      try {
        const videoInputPath = path.resolve(tmpDir, 'input.webm');
        const wavInputPath = path.resolve(tmpDir, 'input.wav');
        const mp4OutputPath = path.resolve(tmpDir, 'output.mp4');

        if (
          !videoInputPath.startsWith(tmpDir + path.sep) ||
          !wavInputPath.startsWith(tmpDir + path.sep) ||
          !mp4OutputPath.startsWith(tmpDir + path.sep)
        ) {
          res.status(400).json({ error: 'Path sementara tidak valid.' });
          return;
        }

        await fs.promises.writeFile(videoInputPath, unpacked.videoBytes);

        const ffmpegArgs = ['-y', '-i', videoInputPath];
        if (unpacked.wavBytes && unpacked.wavBytes.byteLength > 44) {
          await fs.promises.writeFile(wavInputPath, unpacked.wavBytes);
          ffmpegArgs.push('-i', wavInputPath);
        }

        const rawW = Number(req.query.targetWidth);
        const rawH = Number(req.query.targetHeight);
        const targetW =
          Number.isFinite(rawW) && rawW >= 320 && rawW <= 3840 ? Math.round(rawW / 2) * 2 : 0;
        const targetH =
          Number.isFinite(rawH) && rawH >= 320 && rawH <= 3840 ? Math.round(rawH / 2) * 2 : 0;

        if (targetW > 0 && targetH > 0) {
          ffmpegArgs.push('-vf', `scale=${targetW}:${targetH}:flags=lanczos`);
        }

        ffmpegArgs.push(
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-crf',
          '21',
          '-pix_fmt',
          'yuv420p'
        );

        if (unpacked.wavBytes && unpacked.wavBytes.byteLength > 44) {
          ffmpegArgs.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
        } else {
          ffmpegArgs.push('-an');
        }

        ffmpegArgs.push('-movflags', '+faststart', mp4OutputPath);

        await execFileAsync('ffmpeg', ffmpegArgs, {
          timeout: 240000,
          maxBuffer: 16 * 1024 * 1024,
        });

        const mp4Buffer = await fs.promises.readFile(mp4OutputPath);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', String(mp4Buffer.byteLength));
        res.send(mp4Buffer);
      } catch {
        res.status(500).json({
          error: 'Gagal menyusun file MP4 di server.',
        });
      } finally {
        await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
      }
    }
  );

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
