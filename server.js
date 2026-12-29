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
const MIN_AUDIO_BYTES = 64; // reject tiny junk clips before hitting paid STT
const MAX_CONCURRENT_AUDIO = 4; // cap memory footprint of concurrent base64 decodes
const RATE_LIMIT_MAX = 60; // requests per minute per IP on POST /api/*
const HEAVY_RATE_LIMIT_MAX = 20; // stricter limit for expensive multi-API routes
const GLOBAL_RATE_LIMIT_MAX = 300; // global safety cap per minute
const DAILY_API_CAP = Number(process.env.DAILY_API_CAP) || 5000; // rolling 24h credit-drain guard
const HEAVY_ROUTES = new Set(['/api/voice-log', '/api/plan', '/api/form-analyze']);
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
let inFlightAudioUploads = 0;
const ALLOWED_SPEAKERS = new Set([
  ...BULBUL_V4_COACH_VOICES.map((v) => v.id),
  ...BULBUL_V3_SPEAKERS.map((v) => v.id)
]);
const V4_SPEAKER_IDS = new Set(BULBUL_V4_COACH_VOICES.map((v) => v.id));
const V3_SPEAKER_IDS = new Set(BULBUL_V3_SPEAKERS.map((v) => v.id));
const ALLOWED_LANGUAGE_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));
const ALLOWED_GOALS = new Set(['muscle_gain', 'fat_loss', 'strength', 'stay_fit', 'endurance', 'maintenance']);
const ALLOWED_MODES = new Set(['gym', 'home', 'sports']);
const ALLOWED_DIETS = new Set(['veg', 'egg', 'eggetarian', 'non_veg', 'vegan']);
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
  "script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob:",
  "connect-src 'self' https://cdn.jsdelivr.net https://storage.googleapis.com https://akhada.code-host.online",
  "frame-src https://sketchfab.com https://*.sketchfab.com https://open.spotify.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'"
].join('; ');

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': CSP_POLICY,
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self), accelerometer=(), gyroscope=(), xr-spatial-tracking=()'
};

function getSecurityHeaders(req) {
  const isHttps = String(req?.headers?.['x-forwarded-proto'] || '').toLowerCase() === 'https' || process.env.NODE_ENV === 'production';
  return isHttps
    ? { ...SECURITY_HEADERS, 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }
    : SECURITY_HEADERS;
}

function sanitizeProfile(raw = {}) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const goal = ALLOWED_GOALS.has(String(src.goal || '')) ? String(src.goal) : 'muscle_gain';
  const workoutMode = ALLOWED_MODES.has(String(src.workoutMode || '')) ? String(src.workoutMode) : 'gym';
  const dietType = ALLOWED_DIETS.has(String(src.dietType || '')) ? String(src.dietType) : 'veg';
  const weightKg = src.weightKg !== undefined && src.weightKg !== '' ? Number(src.weightKg) : undefined;
  const heightCm = src.heightCm !== undefined && src.heightCm !== '' ? Number(src.heightCm) : undefined;
  const age = src.age !== undefined && src.age !== '' ? Number(src.age) : undefined;
  return {
    name: String(src.name || 'Athlete').replace(/[\r\n<>]+/g, ' ').trim().slice(0, 60) || 'Athlete',
    goal,
    workoutMode,
    dietType,
    ...(Number.isFinite(weightKg) ? { weightKg } : {}),
    ...(Number.isFinite(heightCm) ? { heightCm } : {}),
    ...(Number.isFinite(age) ? { age } : {})
  };
}

const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeJointSnapshot(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = Object.create(null);
  for (const [k, v] of Object.entries(raw).slice(0, 8)) {
    const cleanKey = String(k).replace(/[^\w\-]/g, '').slice(0, 24);
    if (!cleanKey || BLOCKED_KEYS.has(cleanKey)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[cleanKey] = v;
    else if (typeof v === 'string') out[cleanKey] = v.replace(/[\r\n]+/g, ' ').slice(0, 24);
  }
  return out;
}

function parseLanguageCode(raw) {
  if (raw === undefined || raw === null || raw === '') return 'hi-IN';
  const code = String(raw).trim();
  return ALLOWED_LANGUAGE_CODES.has(code) ? code : null;
}

function validateProfileBounds(profile) {
  if (profile.weightKg !== undefined && (profile.weightKg < 25 || profile.weightKg > 250)) {
    return 'Weight must be between 25 and 250 kg.';
  }
  if (profile.heightCm !== undefined && (profile.heightCm < 100 || profile.heightCm > 240)) {
    return 'Height must be between 100 and 240 cm.';
  }
  if (profile.age !== undefined && (profile.age < 10 || profile.age > 100)) {
    return 'Age must be between 10 and 100.';
  }
  return null;
}

function audioExtForMime(mimeType) {
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'm4a';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('mpeg')) return 'mp3';
  return 'webm';
}

const ipRateBuckets = new Map();
let globalRateTimestamps = [];
let dailyWindowStart = Date.now();
let dailyApiCount = 0;

function checkRateLimit(ip, pathname = '') {
  const now = Date.now();
  if (now - dailyWindowStart >= DAILY_WINDOW_MS) {
    dailyWindowStart = now;
    dailyApiCount = 0;
  }
  if (dailyApiCount >= DAILY_API_CAP) {
    return { allowed: false, retryAfterSec: Math.max(60, Math.ceil((DAILY_WINDOW_MS - (now - dailyWindowStart)) / 1000)), daily: true };
  }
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
  dailyApiCount += 1;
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

function hasValidAudioMagic(buf, mimeType) {
  if (!buf || buf.length < 12) return false;
  if (mimeType.includes('wav')) {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE';
  }
  if (mimeType.includes('ogg')) {
    return buf.subarray(0, 4).toString('ascii') === 'OggS';
  }
  if (mimeType.includes('webm')) {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  if (mimeType.includes('mpeg')) {
    return buf.subarray(0, 3).toString('ascii') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
  }
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) {
    return buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  return false;
}

function validateAudioPayload(body) {
  const raw = String(body.audioBase64 || '').replace(/\s+/g, '');
  if (!raw) return { error: 'No audio data provided.' };
  if (raw.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) {
    return { error: 'Invalid base64 audio payload.' };
  }
  const baseMime = String(body.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIMES.has(baseMime)) return { error: 'Unsupported audio MIME type.' };
  const audioBuffer = Buffer.from(raw, 'base64');
  if (audioBuffer.length < MIN_AUDIO_BYTES) return { error: 'Audio clip is too short or empty.' };
  if (!hasValidAudioMagic(audioBuffer, baseMime)) {
    return { error: 'Audio payload does not match declared audio format.' };
  }
  return { audioBuffer, mimeType: baseMime };
}

function sendJson(req, res, statusCode, payload, extraHeaders = {}) {
  if (res.headersSent || res.writableEnded) return;
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...getSecurityHeaders(req),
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
        err.closeConnection = true;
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
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const objErr = new Error('JSON body must be an object.');
          objErr.statusCode = 400;
          reject(objErr);
          return;
        }
        resolve(parsed);
      } catch {
        const err = new Error('Invalid JSON request body.');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', reject);
  });
}

function sendHtml404(req, res) {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 — Akhada</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#09090b;color:#fafafa;font-family:system-ui,sans-serif;text-align:center;padding:2rem}a{display:inline-block;margin-top:1rem;padding:0.65rem 1.2rem;border-radius:999px;background:#e11d2e;color:#fff;text-decoration:none;font-weight:700}p{color:#a1a1aa}</style></head><body><main><h1>404 — Page Not Found</h1><p>This route does not exist on Akhada.</p><a href="/">Back to Akhada</a></main></body></html>`;
  res.writeHead(404, {
    ...getSecurityHeaders(req),
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(html);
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
      const accept = String(req.headers.accept || '');
      if (accept.includes('text/html')) {
        sendHtml404(req, res);
      } else {
        sendJson(req, res, 404, { ok: false, error: 'Not found' });
      }
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      ...getSecurityHeaders(req),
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

function isPrivateOrLoopbackIp(ip) {
  const clean = String(ip || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return false;
  if (clean === '::1' || clean === 'localhost') return true;
  const v4 = clean.startsWith('::ffff:') ? clean.slice(7) : clean;
  if (v4.startsWith('127.') || v4.startsWith('10.') || v4.startsWith('192.168.')) return true;
  const m172 = v4.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
  return false;
}

function sanitizeIp(raw) {
  const clean = String(raw || '').trim().slice(0, 64);
  return /^[0-9a-fA-F:.]+$/.test(clean) ? clean : '';
}

function getClientIp(req) {
  const socketIp = sanitizeIp(req.socket?.remoteAddress) || 'unknown';
  // Trust forwarding headers only when immediately behind a private/loopback reverse proxy (e.g. CodeHost/Nginx)
  if (isPrivateOrLoopbackIp(socketIp)) {
    const cfIp = sanitizeIp(req.headers['cf-connecting-ip']);
    if (cfIp && !isPrivateOrLoopbackIp(cfIp)) return cfIp;
    const realIp = sanitizeIp(req.headers['x-real-ip']);
    if (realIp && !isPrivateOrLoopbackIp(realIp)) return realIp;
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => sanitizeIp(s)).filter(Boolean);
    for (let i = xff.length - 1; i >= 0; i -= 1) {
      if (!isPrivateOrLoopbackIp(xff[i])) return xff[i];
    }
    if (xff.length) return xff[xff.length - 1];
  }
  return socketIp;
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
        res.writeHead(204, { ...getSecurityHeaders(req), ...getCorsHeaders(req) });
        return res.end();
      }

      if (req.method === 'POST' && pathname.startsWith('/api/')) {
        const ct = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        if (ct !== 'application/json') {
          return sendJson(req, res, 415, { ok: false, error: 'Content-Type must be application/json.' });
        }
        const limit = checkRateLimit(getClientIp(req), pathname);
        if (!limit.allowed) {
          return sendJson(
            req,
            res,
            429,
            { ok: false, error: limit.daily ? 'Daily API safety quota reached. Please try again tomorrow.' : 'Too many requests. Please slow down and try again shortly.' },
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
        const languageCode = parseLanguageCode(body.languageCode);
        if (!languageCode) {
          return sendJson(req, res, 400, { ok: false, error: 'Unsupported languageCode.' });
        }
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
        if (inFlightAudioUploads >= MAX_CONCURRENT_AUDIO) {
          return sendJson(req, res, 503, { ok: false, error: 'Audio queue busy — please retry in a few seconds.' }, { 'Retry-After': '5' });
        }
        inFlightAudioUploads += 1;
        try {
          const body = await readJsonBody(req, MAX_AUDIO_BODY_BYTES);
          const parsed = validateAudioPayload(body);
          if (parsed.error) return sendJson(req, res, 400, { ok: false, error: parsed.error });
          const languageCode = parseLanguageCode(body.languageCode);
          if (!languageCode) return sendJson(req, res, 400, { ok: false, error: 'Unsupported languageCode.' });
          const ext = audioExtForMime(parsed.mimeType);
          const stt = await transcribeWithSaaras({
            audioBuffer: parsed.audioBuffer,
            mimeType: parsed.mimeType,
            filename: `akhada-msg.${ext}`,
            languageCode
          });
          return sendJson(req, res, 200, { ok: true, stt });
        } finally {
          inFlightAudioUploads = Math.max(0, inFlightAudioUploads - 1);
        }
      }

      if (req.method === 'POST' && pathname === '/api/voice-log') {
        if (inFlightAudioUploads >= MAX_CONCURRENT_AUDIO) {
          return sendJson(req, res, 503, { ok: false, error: 'Audio queue busy — please retry in a few seconds.' }, { 'Retry-After': '5' });
        }
        inFlightAudioUploads += 1;
        try {
          const body = await readJsonBody(req, MAX_AUDIO_BODY_BYTES);
          const parsed = validateAudioPayload(body);
          if (parsed.error) return sendJson(req, res, 400, { ok: false, error: parsed.error });
          const languageCode = parseLanguageCode(body.languageCode);
          if (!languageCode) return sendJson(req, res, 400, { ok: false, error: 'Unsupported languageCode.' });
          const ext = audioExtForMime(parsed.mimeType);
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
        } finally {
          inFlightAudioUploads = Math.max(0, inFlightAudioUploads - 1);
        }
      }

      if (req.method === 'POST' && pathname === '/api/speak') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const text = String(body.text || '').trim().slice(0, 2000);
        if (!text) {
          return sendJson(req, res, 400, { ok: false, error: 'Text is required for speech synthesis.' });
        }
        const languageCode = parseLanguageCode(body.languageCode);
        if (!languageCode) {
          return sendJson(req, res, 400, { ok: false, error: 'Unsupported languageCode.' });
        }
        let rawSpeaker = body.speaker !== undefined && body.speaker !== null && body.speaker !== ''
          ? String(body.speaker)
          : undefined;
        if (rawSpeaker !== undefined && !ALLOWED_SPEAKERS.has(rawSpeaker)) {
          return sendJson(req, res, 400, { ok: false, error: 'Unknown speaker ID.' });
        }
        const rawModel = body.model !== undefined && body.model !== null && body.model !== ''
          ? String(body.model)
          : undefined;
        if (rawModel !== undefined && rawModel !== 'bulbul:v3' && rawModel !== 'bulbul:v4-flash') {
          return sendJson(req, res, 400, { ok: false, error: 'Unsupported Bulbul model.' });
        }
        if (rawModel !== undefined && rawSpeaker === undefined) {
          rawSpeaker = rawModel === 'bulbul:v3' ? 'priya' : 'ashwin_en_sports_energetic';
        }
        if (rawSpeaker !== undefined && rawModel !== undefined) {
          if (rawModel === 'bulbul:v4-flash' && !V4_SPEAKER_IDS.has(rawSpeaker)) {
            return sendJson(req, res, 400, { ok: false, error: 'Speaker does not belong to bulbul:v4-flash.' });
          }
          if (rawModel === 'bulbul:v3' && !V3_SPEAKER_IDS.has(rawSpeaker)) {
            return sendJson(req, res, 400, { ok: false, error: 'Speaker does not belong to bulbul:v3.' });
          }
        }
        let safePace = 0.98;
        if (body.pace !== undefined && body.pace !== null) {
          if (body.pace === '' || !Number.isFinite(Number(body.pace))) {
            return sendJson(req, res, 400, { ok: false, error: 'Pace must be a valid number.' });
          }
          safePace = Number(body.pace);
        }
        const speech = await speakWithBulbul({
          text,
          languageCode,
          speaker: rawSpeaker,
          model: rawModel,
          pace: safePace,
          temperature: body.temperature !== undefined && body.temperature !== null && body.temperature !== '' ? Number(body.temperature) : undefined
        });
        return sendJson(req, res, 200, { ok: true, speech });
      }

      if (req.method === 'POST' && pathname === '/api/plan') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const profile = sanitizeProfile(body.profile);
        const boundsErr = validateProfileBounds(profile);
        if (boundsErr) return sendJson(req, res, 400, { ok: false, error: boundsErr });
        const languageCode = parseLanguageCode(body.languageCode);
        if (!languageCode) return sendJson(req, res, 400, { ok: false, error: 'Unsupported languageCode.' });
        const plan = await generatePersonalizedPlan({ profile, languageCode });
        return sendJson(req, res, 200, { ok: true, plan });
      }

      if (req.method === 'POST' && pathname === '/api/form-analyze') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const exercise = String(body.exercise || 'Squats').replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
        const rawMode = String(body.workoutMode || 'gym').toLowerCase();
        const workoutMode = ALLOWED_MODES.has(rawMode) ? rawMode : 'gym';
        const languageCode = parseLanguageCode(body.languageCode);
        if (!languageCode) return sendJson(req, res, 400, { ok: false, error: 'Unsupported languageCode.' });
        const result = await analyzeFormSetWithSarvam({
          exercise,
          workoutMode,
          reps: Math.floor(Math.min(500, Math.max(0, Number(body.reps) || 0))),
          durationSec: Math.floor(Math.min(3600, Math.max(0, Number(body.durationSec) || 0))),
          mistakes: Array.isArray(body.mistakes) ? body.mistakes.slice(0, 12).map((m) => String(m).replace(/[\r\n]+/g, ' ').slice(0, 160)) : [],
          jointSnapshot: sanitizeJointSnapshot(body.jointSnapshot),
          languageCode
        });
        return sendJson(req, res, 200, { ok: true, result });
      }

      if (req.method === 'POST' && pathname === '/api/buddy') {
        const body = await readJsonBody(req, MAX_TEXT_BODY_BYTES);
        const message = String(body.message || '').trim().slice(0, 1500);
        if (!message) {
          return sendJson(req, res, 400, { ok: false, error: 'Say something to your Akhada Buddy!' });
        }
        const profile = sanitizeProfile(body.profile);
        const boundsErr = validateProfileBounds(profile);
        if (boundsErr) return sendJson(req, res, 400, { ok: false, error: boundsErr });
        const languageCode = parseLanguageCode(body.languageCode);
        if (!languageCode) return sendJson(req, res, 400, { ok: false, error: 'Unsupported languageCode.' });
        const rawMood = String(body.mood || 'strict').toLowerCase();
        const mood = ['strict', 'hype', 'calm'].includes(rawMood) ? rawMood : 'strict';
        const buddy = await buddyChatHinglish({
          message,
          mood,
          languageCode,
          profile,
          exerciseContext: String(body.exerciseContext || '').replace(/[\r\n]+/g, ' ').slice(0, 80),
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
        const sourceLanguageCode = String(body.sourceLanguageCode || 'auto');
        if (sourceLanguageCode !== 'auto' && !ALLOWED_LANGUAGE_CODES.has(sourceLanguageCode)) {
          return sendJson(req, res, 400, { ok: false, error: 'Unsupported source language code.' });
        }
        const targetLanguageCode = String(body.targetLanguageCode || 'en-IN');
        if (!ALLOWED_LANGUAGE_CODES.has(targetLanguageCode)) {
          return sendJson(req, res, 400, { ok: false, error: 'Unsupported target language code.' });
        }
        const translation = await translateWithMayura({
          input,
          sourceLanguageCode,
          targetLanguageCode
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
      sendJson(req, res, statusCode, { ok: false, error: publicMsg }, err?.closeConnection ? { Connection: 'close' } : {});
      if (err?.closeConnection) {
        res.once('finish', () => req.destroy());
      }
      return;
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
    server.closeAllConnections?.();
    setTimeout(() => process.exit(0), 4000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
