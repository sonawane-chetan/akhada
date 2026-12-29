import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

import {
  INDIAN_LANGUAGES,
  SUPPORTED_LANGUAGES,
  BULBUL_V3_SPEAKERS,
  BULBUL_V4_COACH_VOICES,
  getLanguageByCode
} from '../src/languages.js';
import {
  naturalizeSpeechText,
  prepareTtsInput,
  SARVAM_PRODUCTS,
  generatePersonalizedPlan,
  coachWithSarvam105B,
  evaluateReadinessWithPrism,
  speakWithBulbul,
  translateWithMayura,
  transcribeWithSaaras
} from '../src/sarvam.js';
import { EXERCISES, getExerciseConfig, buildSimulatedFrame, evaluateLandmarks } from '../public/pose.js';
import { createAppServer } from '../server.js';

describe('Languages & Voice Catalogs', () => {
  it('supports 10 Indian languages plus en-IN', () => {
    assert.equal(INDIAN_LANGUAGES.length, 10);
    assert.equal(SUPPORTED_LANGUAGES.length, 11);
    assert.ok(SUPPORTED_LANGUAGES.some((l) => l.code === 'en-IN'));
    assert.equal(getLanguageByCode('ta-IN').name, 'Tamil');
    assert.equal(getLanguageByCode('xx-XX').code, 'hi-IN');
  });

  it('includes curated Bulbul v4 Flash coach voices and 37 classic v3 voices', () => {
    assert.ok(BULBUL_V4_COACH_VOICES.length >= 22);
    assert.ok(BULBUL_V4_COACH_VOICES.some((v) => v.id === 'ashwin_en_sports_energetic'));
    assert.ok(BULBUL_V4_COACH_VOICES.some((v) => v.id === 'ratan_hi_sports'));
    assert.equal(BULBUL_V3_SPEAKERS.length, 37);
  });

  it('registers all 5 Sarvam AI products', () => {
    assert.equal(SARVAM_PRODUCTS.length, 5);
  });
});

describe('TTS Text Normalization & Pronunciation Routing', () => {
  it('expands gym shorthand and strips markdown cleanly', () => {
    const out = naturalizeSpeechText('**3x10** squats at 60kg, rest 90s | 15min walk');
    assert.equal(out, '3 sets of 10 squats at 60 kilo, rest 90 seconds , 15 minutes walk');
  });

  it('routes pure English text to en-IN without mis-triggering Hindi on ambiguous words', () => {
    const res = prepareTtsInput('Stop making excuses! Do five clean reps in the sun with a band.', 'hi-IN');
    assert.equal(res.languageCode, 'en-IN');
    assert.equal(res.text, 'Stop making excuses! Do five clean reps in the sun with a band.');
  });

  it('converts Romanized Hinglish words to Devanagari while keeping English gym words intact', () => {
    const res = prepareTtsInput('Sun! Bahane band kar! Back seedhi rakh, core tight... do aur clean reps nikaal, abhi!', 'hi-IN');
    assert.equal(res.languageCode, 'hi-IN');
    for (const expected of ['सुन', 'बहाने', 'बंद', 'कर', 'सीधी', 'रख', 'निकाल', 'अभी']) {
      assert.ok(res.text.includes(expected), `Expected Devanagari word "${expected}" in "${res.text}"`);
    }
    for (const kept of ['Back', 'core', 'tight', 'clean', 'reps']) {
      assert.ok(res.text.includes(kept), `Expected English word "${kept}" preserved in "${res.text}"`);
    }
  });

  it('preserves existing Devanagari script with requested language', () => {
    const res = prepareTtsInput('शाबाश! कमर सीधी रखो।', 'hi-IN');
    assert.equal(res.languageCode, 'hi-IN');
    assert.equal(res.text, 'शाबाश! कमर सीधी रखो।');
  });

  it('preserves explicitly selected non-Hindi Indian languages even for Romanized text', () => {
    const res = prepareTtsInput('Vanakkam anna, nalla squat pannunga!', 'ta-IN');
    assert.equal(res.languageCode, 'ta-IN');
  });

  it('guards against Object prototype keys in Romanized Hindi lookup', () => {
    const res = prepareTtsInput('constructor bahane kar', 'hi-IN');
    assert.equal(res.languageCode, 'hi-IN');
    assert.ok(!res.text.includes('function Object'), `Prototype leaked: ${res.text}`);
  });
});

describe('22-Exercise Pose Biomechanics Engine', () => {
  it('defines 22 total exercises across gym and home modes', () => {
    assert.equal(EXERCISES.gym.length + EXERCISES.home.length, 22);
  });

  it('defines 10 sports training exercises tagged with the sports they build', () => {
    assert.equal(EXERCISES.sports.length, 10);
    for (const ex of EXERCISES.sports) {
      assert.ok(ex.sport && ex.sport.length > 0, `Missing sport tag for ${ex.id}`);
    }
    const ids = [...EXERCISES.gym, ...EXERCISES.home, ...EXERCISES.sports].map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length, 'Exercise ids must be unique');
  });

  it('simulates and evaluates landmarks cleanly for every exercise', () => {
    const all = [...EXERCISES.gym, ...EXERCISES.home, ...EXERCISES.sports];
    for (const ex of all) {
      const cfg = getExerciseConfig(ex.id);
      assert.ok(cfg.cue && cfg.cue.length > 0, `Missing cue for ${ex.id}`);
      for (const t of [0, 0.5, 1.0]) {
        const lm = buildSimulatedFrame(t, ex.id);
        assert.ok(lm.length >= 29, `Expected >= 29 landmarks for ${ex.id} at t=${t}, got ${lm.length}`);
        const evaluation = evaluateLandmarks(lm, ex.id);
        assert.equal(typeof evaluation.primaryAngle, 'number');
        assert.ok(Number.isFinite(evaluation.primaryAngle), `Non-finite angle for ${ex.id}`);
        assert.ok(Array.isArray(evaluation.issues));
      }
    }
  });
});

describe('Sports Training Plan & Diet', () => {
  it('builds a sports split with pre/post-training fuel in demo mode', async () => {
    const savedKey = process.env.SARVAM_API_KEY;
    delete process.env.SARVAM_API_KEY;
    try {
      const plan = await generatePersonalizedPlan({
        profile: { name: 'Chetan', age: 19, weightKg: 70, heightCm: 175, goal: 'muscle_gain', workoutMode: 'sports', dietType: 'veg' }
      });
      assert.equal(plan.workoutSplit.length, 4);
      assert.ok(plan.workoutSplit[0].day.includes('Explosive'));
      assert.equal(plan.dietPlan.length, 5);
      assert.ok(plan.dietPlan.some((m) => m.meal.startsWith('Pre-Training')));
      assert.ok(plan.dietPlan.some((m) => m.meal.startsWith('Post-Training')));
      assert.equal(plan.proteinGrams, Math.round(70 * 1.8));
    } finally {
      if (savedKey !== undefined) process.env.SARVAM_API_KEY = savedKey;
    }
  });
});

describe('HTTP Server & API Smoke Tests', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = createAppServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('serves /api/health with security headers, 5 products and 10 Indian languages', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.indianLanguagesCount, 10);
    assert.equal(data.sarvamProducts.length, 5);
  });

  it('serves /api/languages and /api/voices with Bulbul v4 Flash defaults', async () => {
    const lr = await fetch(`${baseUrl}/api/languages`);
    assert.equal(lr.status, 200);
    const ld = await lr.json();
    assert.equal(ld.languages.length, 11);

    const vr = await fetch(`${baseUrl}/api/voices`);
    assert.equal(vr.status, 200);
    const vd = await vr.json();
    assert.equal(vd.defaultModel, 'bulbul:v4-flash');
    assert.equal(vd.defaultSpeaker, 'ashwin_en_sports_energetic');
    assert.ok(vd.coachVoices.length >= 22);
    assert.equal(vd.classicVoices.length, 37);
  });

  it('serves main app (Amit Bhai) and Voice Studio HTML pages', async () => {
    const home = await fetch(`${baseUrl}/`);
    assert.equal(home.status, 200);
    const homeHtml = await home.text();
    assert.ok(homeHtml.includes('Amit Bhai'));
    assert.ok(homeHtml.includes('aitBhaiAvatar'));

    const voices = await fetch(`${baseUrl}/voices`);
    assert.equal(voices.status, 200);
    const voicesHtml = await voices.text();
    assert.ok(voicesHtml.includes('ashwin_en_sports_energetic'));
  });

  it('rejects empty POST bodies and malformed JSON with HTTP 400 validation errors', async () => {
    for (const route of ['/api/coach', '/api/speak', '/api/buddy', '/api/transcribe', '/api/readiness', '/api/translate']) {
      const res = await fetch(`${baseUrl}${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      assert.equal(res.status, 400, `Expected 400 for empty POST ${route}`);
    }
    const badJson = await fetch(`${baseUrl}/api/coach`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid'
    });
    assert.equal(badJson.status, 400);

    const badCt = await fetch(`${baseUrl}/api/readiness`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: '{"state":"tired"}'
    });
    assert.equal(badCt.status, 415);

    const badAudio = await fetch(`${baseUrl}/api/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audioBase64: '!!!' })
    });
    assert.equal(badAudio.status, 400);

    const badWeight = await fetch(`${baseUrl}/api/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile: { weightKg: -1000, heightCm: 170 } })
    });
    assert.equal(badWeight.status, 400);
  });

  it('enforces CSP, traversal 403/404, 413 payload limit, and restricted CORS', async () => {
    const health = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example' }
    });
    assert.equal(health.status, 200);
    assert.ok(health.headers.get('content-security-policy')?.includes("default-src 'self'"));
    assert.equal(health.headers.get('access-control-allow-origin'), null);

    const notFound = await fetch(`${baseUrl}/api/nonexistent`);
    assert.equal(notFound.status, 404);

    const traversal = await fetch(`${baseUrl}/..%2fpackage.json`);
    assert.ok(traversal.status === 403 || traversal.status === 404);

    const huge = await fetch(`${baseUrl}/api/readiness`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: 'x'.repeat(140 * 1024) })
    });
    assert.equal(huge.status, 413);
  });
});

describe('Mocked Live Sarvam API Contract Tests', () => {
  const origFetch = globalThis.fetch;
  const origKey = process.env.SARVAM_API_KEY;

  before(() => {
    process.env.SARVAM_API_KEY = 'test-mock-key-only';
  });

  after(() => {
    globalThis.fetch = origFetch;
    if (origKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = origKey;
  });

  it('sends reasoning_effort: null and max_tokens to sarvam-105b', async () => {
    let sentBody = null;
    globalThis.fetch = async (url, opts) => {
      sentBody = JSON.parse(opts.body);
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Sun! Form tight rakh.' }, finish_reason: 'stop' }] }), { status: 200 });
    };
    const out = await coachWithSarvam105B({ message: '3x10 squats', languageCode: 'hi-IN' });
    assert.equal(out.mode, 'live');
    assert.equal(sentBody.model, 'sarvam-105b');
    assert.equal(sentBody.reasoning_effort, null);
    assert.ok(sentBody.max_tokens >= 380);
  });

  it('retries once on HTTP 500 and parses Sarvam Prism response', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      if (calls === 1) return new Response('upstream err', { status: 500 });
      return new Response(JSON.stringify({
        answers: {
          recommendation: { choice: 'deload', probabilities: { push_heavier: 0.05, maintain: 0.2, deload: 0.7, rest_day: 0.05 } },
          injury_risk: { probabilities: { yes: 0.62, no: 0.38 } }
        }
      }), { status: 200 });
    };
    const r = await evaluateReadinessWithPrism({ state: 'shoulder tight' });
    assert.equal(calls, 2);
    assert.equal(r.recommendation, 'deload');
    assert.equal(r.injuryRisk.flagged, true);
  });

  it('clamps bulbul temperature <= 1.0, caches audio, sends mayura model and codemix STT', async () => {
    let ttsCalls = 0;
    let lastTtsBody = null;
    let lastTrBody = null;
    let lastSttMode = null;

    globalThis.fetch = async (url, opts) => {
      if (url.includes('/text-to-speech')) {
        ttsCalls += 1;
        lastTtsBody = JSON.parse(opts.body);
        return new Response(JSON.stringify({ audios: ['AAAA'] }), { status: 200 });
      }
      if (url.includes('/translate')) {
        lastTrBody = JSON.parse(opts.body);
        return new Response(JSON.stringify({ translated_text: 'Vanakkam' }), { status: 200 });
      }
      if (url.includes('/speech-to-text')) {
        lastSttMode = opts.body.get('mode');
        return new Response(JSON.stringify({ transcript: 'aaj leg day' }), { status: 200 });
      }
      throw new Error(`Unexpected URL ${url}`);
    };

    const s1 = await speakWithBulbul({ text: 'Cache test cue', languageCode: 'hi-IN', temperature: 1.9 });
    const s2 = await speakWithBulbul({ text: 'Cache test cue', languageCode: 'hi-IN', temperature: 1.9 });
    assert.equal(lastTtsBody.temperature, 1.0);
    assert.equal(ttsCalls, 1);
    assert.equal(s2.cached, true);
    assert.equal(s1.audioBase64, 'AAAA');

    await translateWithMayura({ input: '**Hello**', targetLanguageCode: 'ta-IN' });
    assert.equal(lastTrBody.model, 'mayura:v1');
    assert.equal(lastTrBody.input, 'Hello');

    const stt = await transcribeWithSaaras({ audioBuffer: Buffer.from('abc'), languageCode: 'hi-IN' });
    assert.equal(lastSttMode, 'codemix');
    assert.equal(stt.transcript, 'aaj leg day');
  });
});
