import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

import {
  INDIAN_LANGUAGES,
  SUPPORTED_LANGUAGES,
  BULBUL_V3_SPEAKERS,
  BULBUL_V4_COACH_VOICES,
  getLanguageByCode
} from '../src/languages.js';
import { naturalizeSpeechText, prepareTtsInput, SARVAM_PRODUCTS, generatePersonalizedPlan } from '../src/sarvam.js';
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
});
