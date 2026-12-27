import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INDIAN_LANGUAGES, SUPPORTED_LANGUAGES, BULBUL_V3_SPEAKERS, BULBUL_V4_COACH_VOICES } from './src/languages.js';
import {
  isLiveMode,
  SARVAM_PRODUCTS,
  coachWithSarvam105B,
  evaluateReadinessWithPrism,
  transcribeWithSaaras,
  speakWithBulbul,
  translateWithMayura,
  generatePersonalizedPlan,
  analyzeFormSetWithSarvam,
  buddyChatHinglish
} from './src/sarvam.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

function loadEnvFile() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const MAX_BODY_BYTES = 12 * 1024 * 1024; // 12 MB for base64 audio clips

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...CORS_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('Request payload too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });

    req.on('error', reject);
  });
}

function serveStaticFile(reqPath, res) {
  const normalized = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, normalized);

  if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== path.join(PUBLIC_DIR, 'index.html')) {
    sendJson(res, 403, { ok: false, error: 'Forbidden' });
    return;
  }

  fs.stat(resolved, (err, stats) => {
    if (err || !stats.isFile()) {
      sendJson(res, 404, { ok: false, error: 'Not found' });
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ['.html', '.css', '.js'].includes(ext) ? 'no-cache, must-revalidate' : 'public, max-age=3600'
    });
    fs.createReadStream(resolved).pipe(res);
  });
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    return res.end();
  }

  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        app: 'Akhada',
        track: 'Resolution 02 — Hit the Gym',
        mode: isLiveMode() ? 'live' : 'demo',
        sarvamProducts: SARVAM_PRODUCTS,
        indianLanguagesCount: INDIAN_LANGUAGES.length,
        timestamp: new Date().toISOString()
      });
    }

    if (req.method === 'GET' && pathname === '/api/languages') {
      return sendJson(res, 200, {
        ok: true,
        indianLanguagesCount: INDIAN_LANGUAGES.length,
        languages: SUPPORTED_LANGUAGES
      });
    }

    if (req.method === 'GET' && pathname === '/api/voices') {
      return sendJson(res, 200, {
        ok: true,
        defaultModel: 'bulbul:v4-flash',
        defaultSpeaker: 'ashwin_en_sports_energetic',
        coachVoices: BULBUL_V4_COACH_VOICES,
        classicVoices: BULBUL_V3_SPEAKERS,
        speakers: BULBUL_V3_SPEAKERS
      });
    }

    if (req.method === 'GET' && pathname === '/voices') {
      return serveStaticFile('/voices.html', res);
    }

    if (req.method === 'POST' && pathname === '/api/coach') {
      const body = await readJsonBody(req);
      const message = String(body.message || '').trim();
      if (!message) {
        return sendJson(res, 400, { ok: false, error: 'Please enter a workout or meal log.' });
      }
      const languageCode = String(body.languageCode || 'hi-IN');
      const [coach, readiness] = await Promise.all([
        coachWithSarvam105B({ message, languageCode, history: body.history }),
        evaluateReadinessWithPrism({ state: message })
      ]);
      return sendJson(res, 200, { ok: true, coach, readiness });
    }

    if (req.method === 'POST' && pathname === '/api/readiness') {
      const body = await readJsonBody(req);
      const state = String(body.state || '').trim();
      if (!state) {
        return sendJson(res, 400, { ok: false, error: 'Please provide a workout/recovery state.' });
      }
      const readiness = await evaluateReadinessWithPrism({ state });
      return sendJson(res, 200, { ok: true, readiness });
    }

    if (req.method === 'POST' && pathname === '/api/voice-log') {
      const body = await readJsonBody(req);
      const audioBase64 = String(body.audioBase64 || '').trim();
      const mimeType = String(body.mimeType || 'audio/webm');
      const languageCode = String(body.languageCode || 'hi-IN');

      if (!audioBase64) {
        return sendJson(res, 400, { ok: false, error: 'No audio data provided.' });
      }

      const audioBuffer = Buffer.from(audioBase64, 'base64');
      const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('mp4') ? 'm4a' : 'webm';
      const stt = await transcribeWithSaaras({
        audioBuffer,
        mimeType,
        filename: `akhada-log.${ext}`,
        languageCode
      });

      const transcriptText = (stt.transcript || '').trim();
      if (!transcriptText) {
        return sendJson(res, 200, { ok: true, stt, coach: null, readiness: null });
      }

      const [coach, readiness] = await Promise.all([
        coachWithSarvam105B({ message: transcriptText, languageCode }),
        evaluateReadinessWithPrism({ state: transcriptText })
      ]);
      return sendJson(res, 200, { ok: true, stt, coach, readiness });
    }

    if (req.method === 'POST' && pathname === '/api/speak') {
      const body = await readJsonBody(req);
      const text = String(body.text || '').trim();
      if (!text) {
        return sendJson(res, 400, { ok: false, error: 'Text is required for speech synthesis.' });
      }
      const speech = await speakWithBulbul({
        text,
        languageCode: String(body.languageCode || 'hi-IN'),
        speaker: body.speaker ? String(body.speaker) : undefined,
        model: body.model ? String(body.model) : undefined,
        pace: body.pace !== undefined ? Number(body.pace) : 1.0,
        temperature: body.temperature !== undefined ? Number(body.temperature) : undefined
      });
      return sendJson(res, 200, { ok: true, speech });
    }

    if (req.method === 'POST' && pathname === '/api/plan') {
      const body = await readJsonBody(req);
      const profile = body.profile || {};
      const languageCode = String(body.languageCode || profile.languageCode || 'hi-IN');
      const plan = await generatePersonalizedPlan({ profile, languageCode });
      return sendJson(res, 200, { ok: true, plan });
    }

    if (req.method === 'POST' && pathname === '/api/form-analyze') {
      const body = await readJsonBody(req);
      const exercise = String(body.exercise || 'Squats').trim();
      const result = await analyzeFormSetWithSarvam({
        exercise,
        workoutMode: String(body.workoutMode || 'gym'),
        reps: Number(body.reps) || 0,
        durationSec: Number(body.durationSec) || 0,
        mistakes: Array.isArray(body.mistakes) ? body.mistakes : [],
        jointSnapshot: body.jointSnapshot || {},
        languageCode: String(body.languageCode || 'hi-IN')
      });
      return sendJson(res, 200, { ok: true, result });
    }

    if (req.method === 'POST' && pathname === '/api/buddy') {
      const body = await readJsonBody(req);
      const message = String(body.message || '').trim();
      if (!message) {
        return sendJson(res, 400, { ok: false, error: 'Say something to your Akhada Buddy!' });
      }
      const buddy = await buddyChatHinglish({
        message,
        profile: body.profile || {},
        exerciseContext: String(body.exerciseContext || ''),
        history: body.history
      });
      return sendJson(res, 200, { ok: true, buddy });
    }

    if (req.method === 'POST' && pathname === '/api/translate') {
      const body = await readJsonBody(req);
      const input = String(body.input || '').trim();
      if (!input) {
        return sendJson(res, 400, { ok: false, error: 'Input text is required for translation.' });
      }
      const translation = await translateWithMayura({
        input,
        sourceLanguageCode: String(body.sourceLanguageCode || 'auto'),
        targetLanguageCode: String(body.targetLanguageCode || 'en-IN')
      });
      return sendJson(res, 200, { ok: true, translation });
    }

    if (req.method === 'GET' && !pathname.startsWith('/api/')) {
      return serveStaticFile(pathname, res);
    }

    return sendJson(res, 404, { ok: false, error: 'Route not found' });
  } catch (err) {
    console.error('[Akhada server error]', err);
    const statusCode = err.message === 'Invalid JSON request body.' ? 400 : 500;
    return sendJson(res, statusCode, { ok: false, error: err.message || 'Internal server error' });
  }
  });
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const PORT = Number(process.env.PORT) || 3000;
  const server = createAppServer();
  server.listen(PORT, '0.0.0.0', () => {
    const modeLabel = isLiveMode() ? 'LIVE (Sarvam API Key detected)' : 'DEMO (Set SARVAM_API_KEY in .env for live API calls)';
    console.log(`Akhada running at http://localhost:${PORT} — Mode: ${modeLabel}`);
  });
}
