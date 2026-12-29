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
    let line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) line = line.slice(7).trim();
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      const hashIdx = value.indexOf(' #');
      if (hashIdx >= 0) value = value.slice(0, hashIdx).trim();
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

// Environment file is loaded only when started directly (not when imported by tests)

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const MAX_TEXT_BODY_BYTES = 128 * 1024; // 128 KB for JSON text routes
const MAX_AUDIO_BODY_BYTES = 12 * 1024 * 1024; // 12 MB only for audio routes
const RATE_LIMIT_MAX = 60; // requests per minute per IP on POST /api/*
const HEAVY_RATE_LIMIT_MAX = 20; // stricter limit for expensive multi-API routes
const GLOBAL_RATE_LIMIT_MAX = 300; // global safety cap per minute
const HEAVY_ROUTES = new Set(['/api/voice-log', '/api/plan', '/api/form-analyze']);
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const ALLOWED_SPEAKERS = new Set([
  ...BULBUL_V4_COACH_VOICES.map((v) => v.id),
  ...BULBUL_V3_SPEAKERS.map((v) => v.id)
]);
const ALLOWED_ORIGINS = new Set([
  'https://akhada.code-host.online',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/mpeg', 'audio/ogg'
]);

const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob:",
  "connect-src 'self' https://cdn.jsdelivr.net https://storage.googleapis.com https://akhada.code-host.online",
  "frame-src https://sketchfab.com https://*.sketchfab.com https://open.spotify.com",
  "worker-src 'self' blob:",
  "base-uri 'self'",
  "form-action 'self'"
].join('; ');

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': CSP_POLICY,
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self), accelerometer=(), gyroscope=()'
};

const ipRateBuckets = new Map();
let globalRateTimestamps = [];

function checkRateLimit(ip, pathname = '') {
  const now = Date.now();
  globalRateTimestamps = globalRateTimestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (globalRateTimestamps.length >= GLOBAL_RATE_LIMIT_MAX) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - globalRateTimestamps[0])) / 1000)) };
  }
  const bucketKey = HEAVY_ROUTES.has(pathname) ? `${ip}:heavy` : ip;
  const maxReqs = HEAVY_ROUTES.has(pathname) ? HEAVY_RATE_LIMIT_MAX : RATE_LIMIT_MAX;
  const entry = ipRateBuckets.get(bucketKey) || [];
  const fresh = entry.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (fresh.length >= maxReqs) {
    ipRateBuckets.set(bucketKey, fresh);
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - fresh[0])) / 1000)) };
  }
  fresh.push(now);
  globalRateTimestamps.push(now);
  ipRateBuckets.set(bucketKey, fresh);
  if (ipRateBuckets.size > 500) {
    for (const [k, times] of ipRateBuckets.entries()) {
      if (!times.length || now - times[times.length - 1] > RATE_LIMIT_WINDOW_MS) ipRateBuckets.delete(k);
    }
    while (ipRateBuckets.size > 1000) {
      const oldestKey = ipRateBuckets.keys().next().value;
      ipRateBuckets.delete(oldestKey);
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

function getCorsHeaders(req) {
  const origin = req.headers.origin;
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };
  if (!origin) return headers;
  if (ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function validateAudioPayload(body) {
  const raw = String(body.audioBase64 || '').replace(/\s+/g, '');
  if (!raw) return { error: 'No audio data provided.' };
  if (!/^[A-Za-z0-9+/=]+$/.test(raw)) return { error: 'Invalid base64 audio payload.' };
  const baseMime = String(body.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  const mimeType = ALLOWED_AUDIO_MIMES.has(baseMime) ? baseMime : 'audio/webm';
  const audioBuffer = Buffer.from(raw, 'base64');
  if (!audioBuffer.length) return { error: 'Empty audio buffer.' };
  return { audioBuffer, mimeType };
}

function sendJson(req, res, statusCode, payload, extraHeaders = {}) {
  if (res.headersSent || res.writableEnded) return;
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    ...getCorsHeaders(req),
    ...extraHeaders,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = MAX_TEXT_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      if (tooLarge) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        tooLarge = true;
        chunks.length = 0;
        const err = new Error('Request payload too large.');
        err.statusCode = 413;
        req.resume(); // drain cleanly so HTTP 413 JSON response can be sent
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (tooLarge) return;
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        const err = new Error('Invalid JSON request body.');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', reject);
  });
}

function serveStaticFile(req, reqPath, res) {
  const normalized = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, normalized);

  if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== path.join(PUBLIC_DIR, 'index.html')) {
    sendJson(req, res, 403, { ok: false, error: 'Forbidden' });
    return;
  }

  fs.stat(resolved, (err, stats) => {
    if (err || !stats.isFile()) {
      sendJson(req, res, 404, { ok: false, error: 'Not found' });
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ['.html', '.css', '.js'].includes(ext) ? 'no-cache, must-revalidate' : 'public, max-age=3600'
    });
    const stream = fs.createReadStream(resolved);
    stream.on('error', (streamErr) => {
      console.error('[Akhada static stream error]', streamErr.message);
      if (!res.headersSent) {
        sendJson(req, res, 500, { ok: false, error: 'Failed to read file' });
      } else {
        res.destroy(streamErr);
      }
    });
    stream.pipe(res);
  });
}

function getClientIp(req) {
  // Rely on socket remoteAddress (avoid trusting client-spoofable leftmost X-Forwarded-For)
  return req.socket?.remoteAddress || 'unknown';
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
    try {
      let url;
      try {
        const safeHost = String(req.headers.host || 'localhost').replace(/[^\w.\-:[\]]/g, '') || 'localhost';
        url = new URL(req.url || '/', `http://${safeHost}`);
      } catch {
        return sendJson(req, res, 400, { ok: false, error: 'Malformed request URL or Host header.' });
      }
      const { pathname } = url;

      if (req.method === 'OPTIONS') {
        res.writeHead(204, { ...SECURITY_HEADERS, ...getCorsHeaders(req) });
        return res.end();
      }

      if (req.method === 'POST' && pathname.startsWith('/api/')) {
        const ct = String(req.headers['content-type'] || '').toLowerCase();
        if (!ct.includes('application/json')) {
          return sendJson(req, res, 415, { ok: false, error: 'Content-Type must be application/json.' });
        }
        const limit = checkRateLimit(getClientIp(req), pathname);
        if (!limit.allowed) {
          return sendJson(
            req,
            res,
            429,
            { ok: false, error: 'Too many requests. Please slow down and try again shortly.' },
            { 'Retry-After': String(limit.retryAfterSec) }
          );
        }
      }

      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(req, res, 200, {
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
        return sendJson(req, res, 200, {
          ok: true,
          indianLanguagesCount: INDIAN_LANGUAGES.length,
          languages: SUPPORTED_LANGUAGES
        });
      }

      if (req.method === 'GET' && pathname === '/api/voices') {
        return sendJson(req, res, 200, {
          ok: true,
          defaultModel: 'bulbul:v4-flash',
          defaultSpeaker: 'ashwin_en_sports_energetic',
          coachVoices: BULBUL_V4_COACH_VOICES,
          classicVoices: BULBUL_V3_SPEAKERS,
          speakers: BULBUL_V3_SPEAKERS
        });
      }

      if (req.method === 'GET' && pathname === '/voices') {
        return serveStaticFile(req, '/voices.html', res);
      }

      if (req.method === 'POST' && pathname === '/api/coach') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const message = String(body.message || '').trim().slice(0, 1500);
        if (!message) {
          return sendJson(req, res, 400, { ok: false, error: 'Please enter a workout or meal log.' });
        }
        const languageCode = String(body.languageCode || 'hi-IN');
        const [coachRes, readyRes] = await Promise.allSettled([
          coachWithSarvam105B({ message, languageCode, history: body.history }),
          evaluateReadinessWithPrism({ state: message })
        ]);
        if (coachRes.status === 'rejected' && readyRes.status === 'rejected') {
          throw coachRes.reason;
        }
        return sendJson(req, res, 200, {
          ok: true,
          coach: coachRes.status === 'fulfilled' ? coachRes.value : null,
          readiness: readyRes.status === 'fulfilled' ? readyRes.value : null
        });
      }

      if (req.method === 'POST' && pathname === '/api/readiness') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const state = String(body.state || '').trim().slice(0, 1500);
        if (!state) {
          return sendJson(req, res, 400, { ok: false, error: 'Please provide a workout/recovery state.' });
        }
        const readiness = await evaluateReadinessWithPrism({ state });
        return sendJson(req, res, 200, { ok: true, readiness });
      }

      if (req.method === 'POST' && pathname === '/api/transcribe') {
        const body = await readJsonBody(req, MAX_AUDIO_BODY_BYTES);
        const parsed = validateAudioPayload(body);
        if (parsed.error) return sendJson(req, res, 400, { ok: false, error: parsed.error });
        const languageCode = String(body.languageCode || 'hi-IN');
        const ext = parsed.mimeType.includes('wav') ? 'wav' : parsed.mimeType.includes('mp4') || parsed.mimeType.includes('m4a') ? 'm4a' : 'webm';
        const stt = await transcribeWithSaaras({
          audioBuffer: parsed.audioBuffer,
          mimeType: parsed.mimeType,
          filename: `akhada-msg.${ext}`,
          languageCode
        });
        return sendJson(req, res, 200, { ok: true, stt });
      }

      if (req.method === 'POST' && pathname === '/api/voice-log') {
        const body = await readJsonBody(req, MAX_AUDIO_BODY_BYTES);
        const parsed = validateAudioPayload(body);
        if (parsed.error) return sendJson(req, res, 400, { ok: false, error: parsed.error });
        const languageCode = String(body.languageCode || 'hi-IN');
        const ext = parsed.mimeType.includes('wav') ? 'wav' : parsed.mimeType.includes('mp4') || parsed.mimeType.includes('m4a') ? 'm4a' : 'webm';
        const stt = await transcribeWithSaaras({
          audioBuffer: parsed.audioBuffer,
          mimeType: parsed.mimeType,
          filename: `akhada-log.${ext}`,
          languageCode
        });

        const transcriptText = (stt.transcript || '').trim().slice(0, 1500);
        if (!transcriptText) {
          return sendJson(req, res, 200, { ok: true, stt, coach: null, readiness: null });
        }

        const [coachRes, readyRes] = await Promise.allSettled([
          coachWithSarvam105B({ message: transcriptText, languageCode }),
          evaluateReadinessWithPrism({ state: transcriptText })
        ]);
        if (coachRes.status === 'rejected' && readyRes.status === 'rejected') {
          throw coachRes.reason;
        }
        return sendJson(req, res, 200, {
          ok: true,
          stt,
          coach: coachRes.status === 'fulfilled' ? coachRes.value : null,
          readiness: readyRes.status === 'fulfilled' ? readyRes.value : null
        });
      }

      if (req.method === 'POST' && pathname === '/api/speak') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const text = String(body.text || '').trim().slice(0, 2000);
        if (!text) {
          return sendJson(req, res, 400, { ok: false, error: 'Text is required for speech synthesis.' });
        }
        const rawSpeaker = body.speaker ? String(body.speaker) : undefined;
        const safeSpeaker = rawSpeaker && ALLOWED_SPEAKERS.has(rawSpeaker) ? rawSpeaker : 'ashwin_en_sports_energetic';
        const safeModel = body.model === 'bulbul:v3' || body.model === 'bulbul:v4-flash' ? body.model : undefined;
        const rawPace = body.pace !== undefined && body.pace !== null ? Number(body.pace) : 0.98;
        const speech = await speakWithBulbul({
          text,
          languageCode: String(body.languageCode || 'hi-IN'),
          speaker: safeSpeaker,
          model: safeModel,
          pace: Number.isFinite(rawPace) ? rawPace : 0.98,
          temperature: body.temperature !== undefined && body.temperature !== null ? Number(body.temperature) : undefined
        });
        return sendJson(req, res, 200, { ok: true, speech });
      }

      if (req.method === 'POST' && pathname === '/api/plan') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const profile = body.profile && typeof body.profile === 'object' ? body.profile : {};
        if (profile.weightKg !== undefined && (Number(profile.weightKg) < 25 || Number(profile.weightKg) > 250 || !Number.isFinite(Number(profile.weightKg)))) {
          return sendJson(req, res, 400, { ok: false, error: 'Weight must be between 25 and 250 kg.' });
        }
        if (profile.heightCm !== undefined && (Number(profile.heightCm) < 100 || Number(profile.heightCm) > 240 || !Number.isFinite(Number(profile.heightCm)))) {
          return sendJson(req, res, 400, { ok: false, error: 'Height must be between 100 and 240 cm.' });
        }
        if (profile.age !== undefined && (Number(profile.age) < 10 || Number(profile.age) > 100 || !Number.isFinite(Number(profile.age)))) {
          return sendJson(req, res, 400, { ok: false, error: 'Age must be between 10 and 100.' });
        }
        const languageCode = String(body.languageCode || profile.languageCode || 'hi-IN');
        const plan = await generatePersonalizedPlan({ profile, languageCode });
        return sendJson(req, res, 200, { ok: true, plan });
      }

      if (req.method === 'POST' && pathname === '/api/form-analyze') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const exercise = String(body.exercise || 'Squats').trim().slice(0, 80);
        const result = await analyzeFormSetWithSarvam({
          exercise,
          workoutMode: String(body.workoutMode || 'gym').slice(0, 24),
          reps: Math.min(500, Math.max(0, Number(body.reps) || 0)),
          durationSec: Math.min(3600, Math.max(0, Number(body.durationSec) || 0)),
          mistakes: Array.isArray(body.mistakes) ? body.mistakes.slice(0, 12).map((m) => String(m).slice(0, 160)) : [],
          jointSnapshot: body.jointSnapshot && typeof body.jointSnapshot === 'object' ? body.jointSnapshot : {},
          languageCode: String(body.languageCode || 'hi-IN')
        });
        return sendJson(req, res, 200, { ok: true, result });
      }

      if (req.method === 'POST' && pathname === '/api/buddy') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const message = String(body.message || '').trim().slice(0, 1500);
        if (!message) {
          return sendJson(req, res, 400, { ok: false, error: 'Say something to your Akhada Buddy!' });
        }
        const rawMood = String(body.mood || 'strict').toLowerCase();
        const mood = ['strict', 'hype', 'calm'].includes(rawMood) ? rawMood : 'strict';
        const buddy = await buddyChatHinglish({
          message,
          mood,
          languageCode: String(body.languageCode || 'hi-IN'),
          profile: body.profile && typeof body.profile === 'object' ? body.profile : {},
          exerciseContext: String(body.exerciseContext || '').slice(0, 80),
          history: body.history
        });
        return sendJson(req, res, 200, { ok: true, buddy });
      }

      if (req.method === 'POST' && pathname === '/api/translate') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const input = String(body.input || '').trim().slice(0, 1000);
        if (!input) {
          return sendJson(req, res, 400, { ok: false, error: 'Input text is required for translation.' });
        }
        const translation = await translateWithMayura({
          input,
          sourceLanguageCode: String(body.sourceLanguageCode || 'auto'),
          targetLanguageCode: String(body.targetLanguageCode || 'en-IN')
        });
        return sendJson(req, res, 200, { ok: true, translation });
      }

      if (req.method === 'GET' && !pathname.startsWith('/api/')) {
        return serveStaticFile(req, pathname, res);
      }

      return sendJson(req, res, 404, { ok: false, error: 'Route not found' });
    } catch (err) {
      const statusCode = err?.statusCode === 413 ? 413 : err?.statusCode === 400 ? 400 : 500;
      if (statusCode === 500) {
        console.error('[Akhada server error]', err);
      }
      const publicMsg = statusCode === 500 ? 'Internal server error. Please try again.' : (err.message || 'Bad request');
      return sendJson(req, res, statusCode, { ok: false, error: publicMsg });
    }
  });
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  loadEnvFile();
  const PORT = Number(process.env.PORT) || 3000;
  const server = createAppServer();
  server.requestTimeout = 40000;
  server.listen(PORT, '0.0.0.0', () => {
    const modeLabel = isLiveMode() ? 'LIVE (Sarvam API Key detected)' : 'DEMO (Set SARVAM_API_KEY in .env for live API calls)';
    console.log(`Akhada running at http://localhost:${PORT} — Mode: ${modeLabel}`);
  });
  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 4000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
