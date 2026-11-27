import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

interface CachedTtsEntry {
  audioBase64: string;
  mimeType: string;
}

const ttsCache = new Map<string, CachedTtsEntry>();
const inFlightTts = new Map<string, Promise<CachedTtsEntry>>();

const ALLOWED_VOICES = new Set(['Charon', 'Kore', 'Puck', 'Fenrir', 'Zephyr']);

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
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
  voiceName: string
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
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/tts', async (req, res) => {
    const body = req.body as
      | { cueId?: unknown; text?: unknown; style?: unknown; voiceName?: unknown }
      | undefined;
    const cueId = typeof body?.cueId === 'string' ? body.cueId.trim() : '';
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const style =
      typeof body?.style === 'string' && body.style.trim()
        ? body.style.trim().slice(0, 200)
        : 'Authoritative Indonesian male emergency broadcast announcer, clear, steady, and urgent Bahasa Indonesia';
    const requestedVoice = typeof body?.voiceName === 'string' ? body.voiceName.trim() : 'Charon';
    const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Charon';

    if (!cueId || !text || text.length > 800) {
      res.status(400).json({
        error: 'Permintaan narasi tidak valid.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const cacheKey = `${cueId}::${voiceName}::${style}::${text}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        voiceName,
        cached: true,
      });
      return;
    }

    try {
      let pending = inFlightTts.get(cacheKey);
      if (!pending) {
        pending = generateGeminiTts(text, style, voiceName);
        inFlightTts.set(cacheKey, pending);
      }

      const result = await pending;
      ttsCache.set(cacheKey, result);
      inFlightTts.delete(cacheKey);

      res.json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        voiceName,
        cached: false,
      });
    } catch (err: unknown) {
      inFlightTts.delete(cacheKey);
      const message = err instanceof Error ? err.message : String(err);

      if (message.includes('MISSING_API_KEY')) {
        res.status(503).json({
          error: 'GEMINI_API_KEY belum terkonfigurasi di server.',
          code: 'MISSING_API_KEY',
        });
        return;
      }

      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Kuota layanan suara AI sedang penuh. Menggunakan subtitle tersinkron.',
          code: 'RATE_LIMITED',
        });
        return;
      }

      if (message.includes('403') || message.includes('400') || message.includes('API_KEY')) {
        res.status(403).json({
          error: 'Kunci API Gemini tidak valid atau belum memiliki izin.',
          code: 'AUTH_ERROR',
        });
        return;
      }

      res.status(502).json({
        error: 'Gagal menghasilkan suara narasi AI.',
        code: 'UPSTREAM_ERROR',
      });
    }
  });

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
