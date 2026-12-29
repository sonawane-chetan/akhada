import { getLanguageByCode } from './languages.js';

const SARVAM_BASE_URL = 'https://api.sarvam.ai';

function getApiKey() {
  const key = (process.env.SARVAM_API_KEY || '').trim();
  if (!key || key === 'your_indus_sarvam_api_key_here') {
    return '';
  }
  return key;
}

export function isLiveMode() {
  return Boolean(getApiKey());
}

export const SARVAM_PRODUCTS = [
  { id: 'sarvam-105b', name: 'Sarvam 105B', endpoint: '/v1/chat/completions' },
  { id: 'sarvam-prism', name: 'Sarvam Prism', endpoint: '/v2/systemone' },
  { id: 'saaras', name: 'Saaras', endpoint: '/speech-to-text' },
  { id: 'bulbul', name: 'Bulbul', endpoint: '/text-to-speech' },
  { id: 'mayura', name: 'Mayura / Sarvam Translate', endpoint: '/translate' }
];

const DEMO_COACH_REPLIES = {
  'hi-IN':
    'Shabaash! Aapke log se lagta hai aapne solid volume lagaya hai. Desi protein estimation: lagbhag 34g–42g protein (dal/paneer/eggs ko dhyan mein rakhte hue). Agla step: left shoulder ya tight muscle ko 5 minute warm-up/band pull-apart dein, agle set mein weight ko maintain rakhein aur 90 second rest lein.',
  'ta-IN':
    'Nalla effort! Innikku workout volume solid-aa irukku. Desi meal estimate: roughly 32g–40g protein. Soreness irukura nala form-la focus pannunga, next set-la weight maintain pannunga, 90 second rest eduthu water kudikavum.',
  'te-IN':
    'Chala bagundi! Mee workout log solid ga undi. Estimated desi meal protein: ~30g–38g. Recovery kosam light mobility stretches cheyandi, hydration maintain cheyandi, mariyu next session-lo gradual progression follow avvandi.',
  'kn-IN':
    'Sakkath prayatna! Nimma workout log chennagi ide. Meal protein andaaju: ~30g–40g. Energy kammi iddare weight maintain madi, form mele gamanakodi, 90 sec rest mattu neerina sevaneyannu mareyabedi.',
  'ml-IN':
    'Nalla effort! Ningalude workout log solid aanu. Estimated desi meal protein: ~32g–42g. Fatigue undenkil intensity kurchu kondu progressive recovery nokkoo, 90 second rest edukkuka.',
  'mr-IN':
    'Chaan mehnat! Tumcha workout log changla aahe. Desi diet protein estimate: ~30g–38g. Back/muscle tight asel tar halka stretching kara, weight maintain kara ani 90 second rest ghya.',
  'bn-IN':
    'Khub bhalo! Aapnar workout log darun hoyeche. Desi khabar protein estimate: ~30g–40g. Ghum kom hoye thakle bhari weight push korben na, form thik rakhun ar 90 sec rest nin.',
  'gu-IN':
    'Saras mehnat! Tamaro workout log saras chhe. Desi diet protein estimate: ~28g–36g. Protein vadharva paneer, dal, dahi ke sprouts add karo ane 90 second rest lo.',
  'pa-IN':
    'Shabaash! Tuhada workout log zabardast hai. Desi diet protein estimate: ~35g–45g. Energy changi hai, form clean rakh ke 1 extra clean rep try karo te paani zaroor piyo.',
  'od-IN':
    'Bahut bhala! Apanka workout log solid achhi. Desi khadya protein estimate: ~28g–36g. Recovery pain light stretching karantu, hydration rakhibe o 90 sec rest niyantu.',
  'en-IN':
    'Solid session! Based on your log, estimated meal protein is around 34g–42g (typical Indian home-meal portions). Keep your form crisp, warm up any tight joints for 5 minutes before ramping weight, take a 90s rest timer, and add a quick high-protein evening snack like roasted chana, curd, or eggs.'
};

function buildDemoReadiness(state = '') {
  const lower = state.toLowerCase();
  const painSignals = ['pain', 'hurt', 'sore', 'tight', 'dukh', 'injury', 'strain', 'fatigue', 'tired', 'no sleep', 'kammi', 'kom'].some((w) => lower.includes(w));
  const strongSignals = ['energy', 'strong', 'good', 'great', 'poori', 'ready', 'fresh', 'solid', 'pr', 'heavy'].some((w) => lower.includes(w));

  let probabilities;
  let injuryRiskProbability;

  if (painSignals) {
    probabilities = {
      push_heavier: 0.08,
      maintain: 0.24,
      deload: 0.49,
      rest_day: 0.19
    };
    injuryRiskProbability = 0.64;
  } else if (strongSignals) {
    probabilities = {
      push_heavier: 0.56,
      maintain: 0.29,
      deload: 0.10,
      rest_day: 0.05
    };
    injuryRiskProbability = 0.14;
  } else {
    probabilities = {
      push_heavier: 0.22,
      maintain: 0.51,
      deload: 0.19,
      rest_day: 0.08
    };
    injuryRiskProbability = 0.26;
  }

  const recommendation = Object.entries(probabilities).sort((a, b) => b[1] - a[1])[0][0];

  return {
    mode: 'demo',
    product: 'Sarvam Prism',
    model: 'sarvam-prism',
    recommendation,
    probabilities,
    injuryRisk: {
      yes: injuryRiskProbability,
      no: Number((1 - injuryRiskProbability).toFixed(2)),
      flagged: injuryRiskProbability >= 0.45
    },
    note: 'Demo mode active — add SARVAM_API_KEY in .env for live Sarvam Prism decisions.'
  };
}

const NON_HINDI_INDIC_CODES = new Set([
  'ta-IN', 'te-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'bn-IN', 'gu-IN', 'pa-IN', 'od-IN'
]);

async function fetchWithRetry(url, options, { timeoutMs = 11000, retries = 1 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(timeoutMs)
      });
      // Only retry transient 5xx server errors (never 429 to avoid credit/rate amplification)
      if (response.status >= 500 && attempt < retries) {
        await response.body?.cancel().catch(() => {});
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
      return response;
    } catch (err) {
      lastErr = err;
      // Do not retry timed-out or aborted non-idempotent POSTs to avoid double-billing and >40s hangs
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError' || attempt >= retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  throw lastErr;
}

function normalizePrismResponse(data, fallbackState) {
  const recQuestion = data?.answers?.recommendation || data?.decisions?.recommendation || data?.recommendation;
  const riskQuestion = data?.answers?.injury_risk || data?.decisions?.injury_risk || data?.injury_risk;

  const rawProbs = recQuestion?.probabilities || recQuestion?.scores || null;
  if (!rawProbs || typeof rawProbs !== 'object') {
    return { ...buildDemoReadiness(fallbackState), mode: 'fallback-heuristic' };
  }

  const probabilities = {
    push_heavier: Number(rawProbs.push_heavier ?? 0),
    maintain: Number(rawProbs.maintain ?? 0),
    deload: Number(rawProbs.deload ?? 0),
    rest_day: Number(rawProbs.rest_day ?? 0)
  };
  const recommendation = recQuestion?.choice || Object.entries(probabilities).sort((a, b) => b[1] - a[1])[0][0];

  const yesProb = Number(
    riskQuestion?.probabilities?.yes ??
    riskQuestion?.probabilities?.true ??
    riskQuestion?.probability ??
    0.25
  );

  return {
    mode: 'live',
    product: 'Sarvam Prism',
    model: 'sarvam-prism',
    recommendation,
    probabilities,
    injuryRisk: {
      yes: yesProb,
      no: Number(Math.max(0, 1 - yesProb).toFixed(2)),
      flagged: yesProb >= 0.45
    }
  };
}

export async function generatePersonalizedPlan({ profile, languageCode = 'hi-IN' }) {
  const lang = getLanguageByCode(languageCode);
  const apiKey = getApiKey();
  const age = profile.age || 22;
  const weight = Number(profile.weightKg) || 70;
  const heightCm = Number(profile.heightCm) || 172;
  const bmi = (weight / ((heightCm / 100) ** 2)).toFixed(1);
  const isSports = profile.workoutMode === 'sports';
  const mode = profile.workoutMode === 'home'
    ? 'Home Workout (bodyweight / minimal equipment)'
    : isSports
      ? 'Sports Training (explosive power, agility, conditioning for cricket, football, kabaddi, badminton)'
      : 'Gym Workout (full equipment)';
  const dietType = profile.dietType || 'veg';
  const goal = profile.goal || 'muscle_gain';

  const fallbackPlan = {
    mode: 'demo',
    product: 'Sarvam 105B',
    summary: `Personalized ${mode} & ${dietType.toUpperCase()} Indian diet plan for ${profile.name || 'Athlete'} (Age ${age}, ${weight}kg, ${heightCm}cm, BMI ${bmi}, Goal: ${goal.replace('_', ' ')}).`,
    calories: isSports
      ? Math.round(weight * 36)
      : goal === 'fat_loss' ? Math.max(1500, Math.round(weight * 24)) : Math.round(weight * 32),
    proteinGrams: Math.round(weight * (isSports ? 1.8 : 1.6)),
    workoutSplit: isSports
      ? [
          { day: 'Day 1 — Explosive Power', exercises: ['Jump Squats 4×8', 'Kettlebell Swings 4×12', 'Medicine Ball Slams 3×10', 'Broad Jumps 3×6'] },
          { day: 'Day 2 — Speed & Agility', exercises: ['Lateral Lunges 3×10/side', 'Ladder / Cone Drills 6 rounds', 'Sprint Mountain Climbers 4×30s', '20m Sprints × 8'] },
          { day: 'Day 3 — Strength & Stability', exercises: ['Single-Leg RDL 3×10/leg', 'Burpee Push-ups 3×10', 'Plank Shoulder Taps 3×40s', 'Bowler Shoulder Raises 3×15'] },
          { day: 'Day 4 — Match Conditioning', exercises: ['Star Jumps 4×30s', 'Shuttle Runs 6×20m', 'Skill Practice 30 min (bat / ball / court)', 'Cool-down Stretch 10 min'] }
        ]
      : profile.workoutMode === 'home'
      ? [
          { day: 'Day 1 — Push', exercises: ['Push-ups 4×12', 'Incline Desk Push-ups 3×15', 'Pike Shoulder Press 3×10', 'Plank 3×45s'] },
          { day: 'Day 2 — Lower', exercises: ['Bodyweight Squats 4×15', 'Reverse Lunges 3×12/leg', 'Glute Bridges 3×15', 'Calf Raises 3×20'] },
          { day: 'Day 3 — Core & Mobility', exercises: ['Dead Bug 3×12', 'Mountain Climbers 3×30s', 'Cat-Cow Stretch 2×10', 'Brisk Walk 25 min'] },
          { day: 'Day 4 — Full Body', exercises: ['Squat to Press 3×12', 'Chair Tricep Dips 3×12', 'Wall Sit 3×45s', 'Jumping Jacks 3×45s'] }
        ]
      : [
          { day: 'Day 1 — Push (Chest/Shoulders/Tri)', exercises: ['Bench Press 4×8-10', 'Incline Dumbbell Press 3×10', 'Dumbbell Shoulder Press 3×12', 'Tricep Pushdown 3×12'] },
          { day: 'Day 2 — Pull (Back/Biceps)', exercises: ['Lat Pulldown 4×10', 'Seated Cable Row 3×12', 'Face Pulls 3×15', 'Dumbbell Bicep Curls 3×12'] },
          { day: 'Day 3 — Legs & Core', exercises: ['Barbell/Goblet Squats 4×10', 'Romanian Deadlift 3×10', 'Walking Lunges 3×12/leg', 'Plank 3×60s'] },
          { day: 'Day 4 — Upper Conditioning', exercises: ['Overhead Press 3×10', 'Dumbbell Rows 3×12', 'Push-ups 3×15', 'Incline Walk 20 min'] }
        ],
    dietPlan: isSports
      ? [
          { meal: 'Breakfast', items: dietType === 'veg' ? 'Poha with peanuts + 1 glass milk + 1 banana' : '3 eggs + 2 multigrain toast + 1 glass milk + 1 banana' },
          { meal: 'Pre-Training (60–90 min before)', items: '2 bananas or 1 bowl sabudana / dates (4–5) + water — fast carbs for energy' },
          { meal: 'Post-Training Recovery', items: dietType === 'veg' ? 'Sattu shake or paneer roll + nimbu-pani with a pinch of salt (electrolytes)' : 'Chicken / egg wrap + nimbu-pani with salt & sugar (electrolytes)' },
          { meal: 'Lunch', items: dietType === 'non_veg' ? 'Rice + chicken curry + dal + curd + salad' : 'Rice + rajma / chole + 2 roti + curd + salad' },
          { meal: 'Dinner', items: dietType === 'veg' ? 'Moong dal khichdi + paneer bhurji + coconut water' : 'Fish / egg curry + 2 roti + sauteed veggies + coconut water' }
        ]
      : [
      { meal: 'Breakfast', items: dietType === 'veg' ? 'Besan chilla (2) + dahi + 1 banana' : '3 boiled/scrambled eggs + 2 multigrain toast + chai (low sugar)' },
      { meal: 'Lunch', items: dietType === 'non_veg' ? '2 roti + grilled chicken/fish curry + dal + cucumber salad' : '2 roti + 1 katori thick dal + 100g paneer bhurji + salad' },
      { meal: 'Evening Snack', items: 'Roasted chana (50g) + black coffee or whey/buttermilk' },
      { meal: 'Dinner', items: dietType === 'veg' ? 'Soya chunk pulao or moong dal khichdi + 1 bowl curd' : 'Egg bhurji (3 eggs) or chicken tikka + 1-2 roti + veggies' }
    ]
  };

  if (!apiKey) {
    return fallbackPlan;
  }

  const summaryLangRule = NON_HINDI_INDIC_CODES.has(lang.code)
    ? `2 encouraging lines in ${lang.name} (${lang.code})`
    : lang.code === 'en-IN'
      ? `2 encouraging lines in crisp Indian English`
      : `2 encouraging lines in Hinglish/English`;

  const prompt = [
    `Create a practical Indian fitness & diet plan as strict JSON only (no markdown fences).`,
    `User profile: Name=${profile.name}, Age=${age}, Weight=${weight}kg, Height=${heightCm}cm, BMI=${bmi}, Goal=${goal}, WorkoutMode=${mode}, DietType=${dietType}, PreferredLanguage=${lang.name}.`,
    `Return JSON with EXACT keys:`,
    `{ "summary": string (${summaryLangRule}), "calories": number, "proteinGrams": number, "workoutSplit": [{ "day": string, "exercises": [string] }] (4 days), "dietPlan": [{ "meal": string, "items": string }] (${isSports ? '5 Indian sports-nutrition meals: Breakfast, Pre-Training, Post-Training Recovery (with electrolytes like nimbu-pani or coconut water), Lunch, Dinner' : '4 Indian home-friendly meals: Breakfast, Lunch, Evening Snack, Dinner'}) }`,
    isSports ? `This athlete trains for sports: focus the split on explosive power, speed, agility, injury prevention and match conditioning (cricket, football, kabaddi, badminton), and fuel with higher carbs around training.` : ''
  ].filter(Boolean).join('\n');

  const response = await fetchWithRetry(`${SARVAM_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'sarvam-105b',
      reasoning_effort: null,
      max_tokens: 1400,
      temperature: 0.4,
      messages: [
        { role: 'system', content: 'You are an expert Indian strength coach and nutritionist. Output valid JSON only.' },
        { role: 'user', content: prompt }
      ]
    })
  });

  if (!response.ok) {
    console.warn(`[Sarvam 105B plan fallback] HTTP ${response.status}`);
    return { ...fallbackPlan, mode: 'live-fallback' };
  }

  const data = await response.json();
  if (data?.choices?.[0]?.finish_reason === 'length') {
    console.warn('[Sarvam 105B plan] finish_reason=length');
  }
  const raw = data?.choices?.[0]?.message?.content?.trim() || '';
  try {
    let cleaned = raw.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed.workoutSplit) && Array.isArray(parsed.dietPlan)) {
      return {
        mode: 'live',
        product: 'Sarvam 105B',
        summary: parsed.summary || fallbackPlan.summary,
        calories: Number(parsed.calories) || fallbackPlan.calories,
        proteinGrams: Number(parsed.proteinGrams) || fallbackPlan.proteinGrams,
        workoutSplit: parsed.workoutSplit,
        dietPlan: parsed.dietPlan
      };
    }
  } catch {
    // fallback if JSON parsing fails
  }
  return { ...fallbackPlan, mode: 'live-fallback', note: raw.slice(0, 280) };
}

export async function analyzeFormSetWithSarvam({ exercise, workoutMode, reps, durationSec, mistakes = [], jointSnapshot = {}, languageCode = 'hi-IN' }) {
  const apiKey = getApiKey();
  const lang = getLanguageByCode(languageCode);
  const mistakeList = Array.isArray(mistakes) && mistakes.length > 0 ? mistakes : ['No major form issue detected — clean reps!'];
  const summaryState = `Exercise: ${exercise} (${workoutMode}), Reps: ${reps}, Duration: ${durationSec}s, Mistakes: ${mistakeList.join('; ')}, Angles: ${JSON.stringify(jointSnapshot)}`;

  if (!apiKey) {
    const readiness = await evaluateReadinessWithPrism({ state: summaryState });
    const hasMistakes = mistakes.length > 0;
    return {
      mode: 'demo',
      product: 'Sarvam 105B',
      analysis: hasMistakes
        ? `Ruk ja! ${exercise} ke ${reps} reps kiye, par yeh form bilkul unacceptable hai: ${mistakeList.join(', ')}. Agar aise ego-lifting continue ki to lower back strain ya joint tendon damage pakka hai. Next set mein weight kam kar, 2 second slow neeche jaa, aur core lock rakh!`
        : `Theek hai, ${exercise} ke ${reps} clean reps nikle — par abhi relax mat ho! Agle set mein bhi yahi discipline aur full range of motion rakhna. 90 seconds rest le aur wapas lag jaa!`,
      injuryWarning: hasMistakes
        ? `Potential risk: ${mistakeList[0]} can overload the surrounding joint/tendon and cause strain if repeated with heavy weight.`
        : 'Low risk — joints stayed within a safe range of motion.',
      readiness
    };
  }

  const hasMistakes = Array.isArray(mistakes) && mistakes.length > 0;
  const formLangRule = NON_HINDI_INDIC_CODES.has(lang.code)
    ? `Respond in natural, commanding ${lang.name} (${lang.code}) with clear gym cues.`
    : lang.code === 'en-IN'
      ? 'Respond in sharp, commanding Indian English.'
      : 'Speak in sharp, commanding Hinglish (easy Latin script, like "Sun!", "Ruk ja!", "Form sahi kar!").';

  const prompt = hasMistakes
    ? [
        `You are Amit Bhai, a strict, no-excuses Indian gym ustad. ${formLangRule}`,
        `The user just finished a camera-tracked set of ${exercise} (${workoutMode}) with REAL detected form issues.`,
        `Stats: ${reps} reps in ${durationSec}s.`,
        `Measured joint angles snapshot: ${JSON.stringify(jointSnapshot)}`,
        `Detected form issues: ${mistakeList.join('; ')}`,
        `Give a crisp 3-part tough-love critique (3-4 complete short sentences, zero sugarcoating, never abusive):`,
        `1. Call out the exact sloppy issue directly.`,
        `2. State the exact injury or muscle/joint damage risked by repeating that flaw.`,
        `3. One sharp, non-negotiable correction for the next set + a commanding closing line.`,
        `Always end on a complete sentence.`
      ].join('\n')
    : [
        `You are Amit Bhai, a strict, no-excuses Indian gym ustad. ${formLangRule}`,
        `The user just finished a camera-tracked set of ${exercise} (${workoutMode}) with GOOD FORM and zero detected alignment issues.`,
        `Stats: ${reps} reps in ${durationSec}s.`,
        `Measured joint angles snapshot: ${JSON.stringify(jointSnapshot)}`,
        `IMPORTANT: Do NOT invent form flaws, ego-lifting, or meniscus/back injury warnings because the tracked alignment was clean!`,
        `Give a crisp 3-sentence reply:`,
        `1. Briefly acknowledge the clean, disciplined set (no over-praising).`,
        `2. Note one practical tempo or breathing cue to keep the next set equally sharp.`,
        `3. Give a short rest-and-go command for the next set.`
      ].join('\n');

  const [readyRes, llmRes] = await Promise.allSettled([
    evaluateReadinessWithPrism({ state: summaryState }),
    fetchWithRetry(`${SARVAM_BASE_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'sarvam-105b',
        reasoning_effort: null,
        max_tokens: 450,
        temperature: 0.65,
        messages: [
          { role: 'system', content: 'You are Amit Bhai, a strict, no-excuses Indian strength coach speaking in sharp Hinglish. Zero sugarcoating, disciplined tough love, never abusive, always safety-first on injury risk. Always write complete sentences.' },
          { role: 'user', content: prompt }
        ]
      })
    })
  ]);

  if (llmRes.status === 'rejected') {
    throw llmRes.reason;
  }
  const response = llmRes.value;
  if (!response.ok) {
    throw new Error(`Sarvam 105B form analysis error (${response.status})`);
  }

  const data = await response.json();
  if (data?.choices?.[0]?.finish_reason === 'length') {
    console.warn('[Sarvam 105B form-analyze] finish_reason=length');
  }
  const analysis = data?.choices?.[0]?.message?.content?.trim() || 'Set complete! Keep your form crisp next round.';
  const readiness = readyRes.status === 'fulfilled' ? readyRes.value : null;

  return {
    mode: 'live',
    product: 'Sarvam 105B',
    analysis,
    injuryWarning: mistakes.length > 0
      ? `Detected: ${mistakes.join(' · ')} — slow down and fix alignment before adding weight.`
      : 'Clean alignment detected across the tracked set.',
    readiness
  };
}

export async function buddyChatHinglish({ message, mood = 'strict', languageCode = 'hi-IN', profile = {}, exerciseContext = '', history = [] }) {
  const apiKey = getApiKey();
  const lang = getLanguageByCode(languageCode);

  if (!apiKey) {
    const toneLine = mood === 'calm'
      ? `Sun ${profile.name || 'athlete'}, aaram se saans le aur steady pace rakh.`
      : mood === 'hype'
        ? `Aaja ${profile.name || 'champ'}, aaj poora session phodna hai!`
        : `Sun ${profile.name || 'athlete'}! Bahane band kar, phone side rakh aur set poora kar.`;
    return {
      mode: 'demo',
      product: 'Sarvam 105B',
      reply: `${toneLine} Form tight rakh aur protein target hit kar. Demo mode active hai, live coach ke liye API key add karo.`
    };
  }

  const moodTone = mood === 'calm'
    ? 'calm, steady, reassuring recovery coach — grounded, warm, practical, never shouting'
    : mood === 'hype'
      ? 'high-energy, pumped-up gym spotter — intense motivation, positive fire, no negativity'
      : 'STRICT, disciplined, no-excuses Indian gym ustad — tough love, direct commands, zero sugarcoating';

  const langInstruction = NON_HINDI_INDIC_CODES.has(lang.code)
    ? `Respond in natural ${lang.name} (${lang.code}) with clear everyday gym words.`
    : lang.code === 'en-IN'
      ? 'Respond in sharp, natural Indian English.'
      : 'Speak in sharp, natural Hinglish (Roman Hindi + English).';

  const systemPrompt = [
    `You are "Amit Bhai" — an Indian gym coach. ${langInstruction}`,
    `Current coaching attitude: ${moodTone}.`,
    `User: ${profile.name || 'Athlete'}, Goal: ${profile.goal || 'fitness'}, Mode: ${profile.workoutMode || 'gym'}, Diet: ${profile.dietType || 'veg'}, Current Exercise: ${exerciseContext || 'General workout'}.`,
    `ALWAYS directly answer the user's specific question (e.g. if they ask for vegetarian protein, list real budget Indian foods like paneer, soya chunks, dal, roasted chana, curd, sprouts with protein amounts; if they ask for a 15-min challenge, give exact moves & reps; if they mention sharp pain, tell them to stop immediately and consult a physio).`,
    `Write 2-4 crisp, COMPLETE sentences. Never leave a sentence cut off. Never be abusive or cruel.`
  ].join(' ');

  const sanitizedHistory = Array.isArray(history)
    ? history
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }))
        .slice(-8)
    : [];

  const response = await fetchWithRetry(`${SARVAM_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'sarvam-105b',
      reasoning_effort: null,
      max_tokens: 380,
      temperature: 0.65,
      messages: [
        { role: 'system', content: systemPrompt },
        ...sanitizedHistory,
        { role: 'user', content: String(message || '').slice(0, 1500) }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Sarvam 105B buddy error (${response.status})`);
  }

  const data = await response.json();
  if (data?.choices?.[0]?.finish_reason === 'length') {
    console.warn('[Sarvam 105B buddy] finish_reason=length');
  }
  return {
    mode: 'live',
    product: 'Sarvam 105B',
    reply: data?.choices?.[0]?.message?.content?.trim() || 'Chal bhai, agla set phodte hain!'
  };
}

export async function coachWithSarvam105B({ message, languageCode = 'hi-IN', history = [] }) {
  const lang = getLanguageByCode(languageCode);
  const apiKey = getApiKey();

  if (!apiKey) {
    return {
      mode: 'demo',
      product: 'Sarvam 105B',
      model: 'sarvam-105b',
      languageCode: lang.code,
      languageName: lang.name,
      reply: DEMO_COACH_REPLIES[lang.code] || DEMO_COACH_REPLIES['en-IN'],
      note: 'Demo mode active — add SARVAM_API_KEY in .env for live Sarvam 105B coaching.'
    };
  }

  const systemPrompt = [
    `You are Amit Bhai at Akhada — a strict, no-nonsense Indian strength coach and desi nutritionist.`,
    `Always respond in ${lang.name} (${lang.code}) using sharp, direct, disciplined coaching language — zero fluff, tough love, never abusive.`,
    `Keep replies concise (3-4 short, COMPLETE commanding sentences — never cut off mid-sentence):`,
    `1. Call out the effort straight — acknowledge discipline only if earned, call out skipped work or low volume directly.`,
    `2. Estimate protein & calories if any Indian food is mentioned (roti, dal, poha, idli, paneer, eggs, ragi, rajma, etc.) and call out low protein bluntly.`,
    `3. Give 1 non-negotiable form/overload command and an exact rest timer.`,
    `If real pain or injury is mentioned, strictly command them to stop that movement immediately and consult a qualified physio or doctor.`
  ].join(' ');

  const sanitizedHistory = Array.isArray(history)
    ? history
        .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
        .map((item) => ({ role: item.role, content: item.content.slice(0, 1000) }))
        .slice(-6)
    : [];

  const response = await fetchWithRetry(`${SARVAM_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'sarvam-105b',
      reasoning_effort: null,
      max_tokens: 450,
      temperature: 0.65,
      messages: [
        { role: 'system', content: systemPrompt },
        ...sanitizedHistory,
        { role: 'user', content: String(message || '').slice(0, 1500) }
      ]
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Sarvam 105B API error (${response.status}): ${errText.slice(0, 240)}`);
  }

  const data = await response.json();
  if (data?.choices?.[0]?.finish_reason === 'length') {
    console.warn('[Sarvam 105B coach] finish_reason=length');
  }
  const reply = data?.choices?.[0]?.message?.content?.trim() || 'Could not generate a coaching note right now.';

  return {
    mode: 'live',
    product: 'Sarvam 105B',
    model: 'sarvam-105b',
    languageCode: lang.code,
    languageName: lang.name,
    reply
  };
}

export async function evaluateReadinessWithPrism({ state }) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return buildDemoReadiness(state);
  }

  const response = await fetchWithRetry(`${SARVAM_BASE_URL}/v2/systemone`, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'sarvam-prism',
      state,
      questions: {
        recommendation: {
          type: 'choice',
          instructions: 'Based on the workout, fatigue, sleep, soreness, and diet state, what should the lifter do next?',
          criteria: {
            push_heavier: 'High energy, good sleep, no pain or soreness — ready to increase weight or reps',
            maintain: 'Normal session energy and mild fatigue — keep current weight and focus on clean form',
            deload: 'Noticeable soreness, tightness, low sleep, or fatigue — reduce weight and focus on mobility',
            rest_day: 'Sharp pain, acute injury, severe exhaustion, or illness — skip lifting and recover'
          }
        },
        injury_risk: {
          type: 'choice',
          instructions: 'Is there an elevated pain, soreness, or injury risk that calls for extra caution?',
          criteria: {
            yes: 'Pain, joint tightness, soreness, poor recovery, or injury risk is present',
            no: 'No pain or injury risk signals; safe normal training state'
          }
        }
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Sarvam Prism API error (${response.status}): ${errText.slice(0, 240)}`);
  }

  const data = await response.json();
  return normalizePrismResponse(data, state);
}

export async function transcribeWithSaaras({ audioBuffer, mimeType = 'audio/webm', filename = 'workout-log.webm', languageCode = 'hi-IN' }) {
  const lang = getLanguageByCode(languageCode);
  const apiKey = getApiKey();

  if (!apiKey) {
    return {
      mode: 'demo',
      product: 'Saaras',
      model: 'saaras:v4',
      languageCode: lang.code,
      transcript: lang.samplePrompt,
      note: 'Demo mode active — returning sample transcript. Add SARVAM_API_KEY for live Saaras STT.'
    };
  }

  const formData = new FormData();
  const blob = new Blob([audioBuffer], { type: mimeType });
  formData.append('file', blob, filename);
  formData.append('model', 'saaras:v4');
  formData.append('language_code', lang.code);
  formData.append('mode', 'codemix');

  const response = await fetchWithRetry(`${SARVAM_BASE_URL}/speech-to-text`, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey
    },
    body: formData
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.warn(`[Saaras STT HTTP ${response.status}]`, errText.slice(0, 240));
    if (response.status === 400 || response.status === 422) {
      const err = new Error('Audio could not be transcribed — please send a valid audio clip.');
      err.statusCode = 400;
      throw err;
    }
    throw new Error(`Saaras STT API error (${response.status})`);
  }

  const data = await response.json();
  return {
    mode: 'live',
    product: 'Saaras',
    model: 'saaras:v4',
    languageCode: data?.language_code || lang.code,
    transcript: data?.transcript || ''
  };
}

export function naturalizeSpeechText(raw) {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#]+/g, '')
    .replace(/(\d+)\s*[x×]\s*(\d+)/gi, '$1 sets of $2')
    .replace(/(\d+(?:\.\d+)?)\s*kg\b/gi, '$1 kilo')
    .replace(/(\d+)\s*(?:sec|secs)\b/gi, '$1 seconds')
    .replace(/\b(\d{1,3})s\b/g, '$1 seconds')
    .replace(/(\d+)\s*(?:min|mins)\b/gi, '$1 minutes')
    .replace(/[·|]+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const ROMAN_HINDI_TO_DEVANAGARI = {
  // Unambiguous Hindi/Hinglish words
  bahane: 'बहाने', bahana: 'बहाना', kar: 'कर', karo: 'करो', karna: 'करना', karke: 'करके',
  seedhi: 'सीधी', seedha: 'सीधा', rakh: 'रख', rakho: 'रखो', rakhna: 'रखना',
  ek: 'एक', teen: 'तीन', char: 'चार', paanch: 'पाँच', aur: 'और',
  nikaal: 'निकाल', nikal: 'निकाल', nikalo: 'निकालो', abhi: 'अभी',
  khatam: 'ख़त्म', ruk: 'रुक', jaa: 'जा', jao: 'जाओ',
  yeh: 'यह', ye: 'यह', kya: 'क्या', hai: 'है', hain: 'हैं',
  andar: 'अंदर', bahar: 'बाहर', rahe: 'रहे', raha: 'रहा', rahi: 'रही',
  kam: 'कम', zyada: 'ज़्यादा', jyada: 'ज़्यादा',
  laga: 'लगा', lagao: 'लगाओ', lagaye: 'लगाए',
  sirf: 'सिर्फ़', roti: 'रोटी', chai: 'चाय', dal: 'दाल', paneer: 'पनीर', dahi: 'दही',
  nahi: 'नहीं', nahin: 'नहीं', banega: 'बनेगा', banta: 'बनता',
  aaj: 'आज', kal: 'कल', poora: 'पूरा', pura: 'पूरा',
  koi: 'कोई', bhai: 'भाई', dost: 'दोस्त', shabaash: 'शाबाश', bas: 'बस',
  thoda: 'थोड़ा', thodi: 'थोड़ी', tu: 'तू', tum: 'तुम',
  lega: 'लेगा', lo: 'लो', mat: 'मत', bana: 'बना',
  sahi: 'सही', galat: 'ग़लत', warna: 'वरना',
  mein: 'में', neeche: 'नीचे', upar: 'ऊपर',
  paani: 'पानी', pani: 'पानी', neend: 'नींद', mann: 'मन',
  bilkul: 'बिल्कुल', dhyaan: 'ध्यान', dhyan: 'ध्यान',
  agle: 'अगले', agla: 'अगला', theek: 'ठीक', halka: 'हल्का', bhari: 'भारी',
  chalo: 'चलो', chal: 'चल', pakka: 'पक्का', yahan: 'यहाँ', chalte: 'चलते',
  sab: 'सब', phir: 'फिर', khol: 'खोल', dabba: 'डब्बा', toh: 'तो',
  agar: 'अगर', aise: 'ऐसे', bhi: 'भी', gaya: 'गया', gaye: 'गए',
  kiye: 'किए', kiya: 'किया', khaya: 'खाया', peena: 'पीना', pee: 'पी',
  kamar: 'कमर', peeth: 'पीठ', ghutne: 'घुटने', kandhe: 'कंधे',
  kaafi: 'काफ़ी', samay: 'समय', zaroor: 'ज़रूर', raho: 'रहो',
  // Contextual words (only mapped after Hinglish is confirmed; never trigger detection alone)
  sun: 'सुन', band: 'बंद', do: 'दो', ja: 'जा', se: 'से', ya: 'या',
  le: 'ले', me: 'में', pe: 'पे', par: 'पर', ko: 'को', ka: 'का',
  ki: 'की', ke: 'के', to: 'तो', hi: 'ही', ho: 'हो'
};

const AMBIGUOUS_EN_WORDS = new Set([
  'sun', 'band', 'do', 'ja', 'se', 'ya', 'le', 'me', 'pe', 'par',
  'ko', 'ka', 'ki', 'ke', 'to', 'hi', 'ho',
  'mat', 'dal', 'paneer', 'roti', 'chai', 'dahi'
]);

const INDIC_SCRIPT_RE = /[\u0900-\u0D7F]/;

export function prepareTtsInput(rawText, requestedLangCode = 'hi-IN') {
  const cleaned = naturalizeSpeechText(rawText).slice(0, 2000);
  if (INDIC_SCRIPT_RE.test(cleaned)) {
    return { text: cleaned, languageCode: requestedLangCode };
  }

  // Preserve explicitly chosen non-Hindi Indian languages even for Romanized text
  if (NON_HINDI_INDIC_CODES.has(requestedLangCode)) {
    return { text: cleaned, languageCode: requestedLangCode };
  }

  // Count unambiguous Hinglish/Hindi words before deciding pronunciation mode
  let hindiHits = 0;
  const seen = new Set();
  const words = cleaned.toLowerCase().match(/[a-z]+/g) || [];
  for (const w of words) {
    if (Object.hasOwn(ROMAN_HINDI_TO_DEVANAGARI, w) && !AMBIGUOUS_EN_WORDS.has(w) && !seen.has(w)) {
      seen.add(w);
      hindiHits += 1;
    }
  }

  if (hindiHits >= 2) {
    const mapped = cleaned.replace(/\b([A-Za-z]+)\b/g, (match) => {
      const k = match.toLowerCase();
      return Object.hasOwn(ROMAN_HINDI_TO_DEVANAGARI, k) ? ROMAN_HINDI_TO_DEVANAGARI[k] : match;
    });
    return { text: mapped, languageCode: 'hi-IN' };
  }

  // Pure English text: force en-IN phonetics so English words are pronounced accurately
  return { text: cleaned, languageCode: 'en-IN' };
}

const ttsCache = new Map();
const TTS_CACHE_MAX = 25;
const TTS_CACHE_MAX_BYTES = 12 * 1024 * 1024;
let ttsCacheBytes = 0;

function evictTtsCacheIfNeeded(incomingBytes = 0) {
  while (ttsCache.size > 0 && (ttsCache.size >= TTS_CACHE_MAX || ttsCacheBytes + incomingBytes > TTS_CACHE_MAX_BYTES)) {
    const oldestKey = ttsCache.keys().next().value;
    const oldestVal = ttsCache.get(oldestKey);
    ttsCacheBytes = Math.max(0, ttsCacheBytes - (oldestVal?.audioBase64?.length || 0));
    ttsCache.delete(oldestKey);
  }
}

export async function speakWithBulbul({ text, languageCode = 'hi-IN', speaker, pace, model, temperature } = {}) {
  const lang = getLanguageByCode(languageCode);
  const apiKey = getApiKey();
  const defaultSpeaker = model === 'bulbul:v3'
    ? (lang.speaker || 'priya')
    : model === 'bulbul:v4-flash'
      ? 'ashwin_en_sports_energetic'
      : (NON_HINDI_INDIC_CODES.has(lang.code) && lang.speaker ? lang.speaker : 'ashwin_en_sports_energetic');
  const selectedSpeaker = speaker || defaultSpeaker;
  const selectedModel = model || (selectedSpeaker.includes('_') ? 'bulbul:v4-flash' : 'bulbul:v3');
  const safePace = Math.min(1.4, Math.max(0.7, Number.isFinite(Number(pace)) ? Number(pace) : 0.98));
  const safeTemp = Math.min(1.0, Math.max(0.1, Number.isFinite(Number(temperature)) ? Number(temperature) : 0.65));
  const prepared = prepareTtsInput(text, lang.code);

  if (!apiKey) {
    return {
      mode: 'demo',
      product: 'Bulbul',
      model: selectedModel,
      speaker: selectedSpeaker,
      languageCode: prepared.languageCode,
      audioBase64: null,
      useBrowserFallback: true,
      note: 'Demo mode active — using browser speech synthesis preview. Add SARVAM_API_KEY for live Bulbul TTS.'
    };
  }

  const cacheKey = `${selectedModel}|${selectedSpeaker}|${prepared.languageCode}|${safePace.toFixed(2)}|${safeTemp.toFixed(2)}|${prepared.text}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    // True LRU refresh
    ttsCache.delete(cacheKey);
    ttsCache.set(cacheKey, cached);
    return { ...cached, cached: true };
  }

  const payload = {
    text: prepared.text,
    language_code: prepared.languageCode,
    model: selectedModel,
    speaker: selectedSpeaker,
    speech_sample_rate: 24000,
    pace: safePace,
    enable_preprocessing: true
  };

  if (selectedModel === 'bulbul:v4-flash') {
    payload.temperature = safeTemp;
  }

  const response = await fetchWithRetry(`${SARVAM_BASE_URL}/text-to-speech`, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Bulbul TTS API error (${response.status}): ${errText.slice(0, 240)}`);
  }

  const data = await response.json();
  const audioBase64 = Array.isArray(data?.audios) ? data.audios[0] : null;
  const result = {
    mode: 'live',
    product: 'Bulbul',
    model: selectedModel,
    speaker: selectedSpeaker,
    languageCode: prepared.languageCode,
    audioBase64,
    mimeType: 'audio/wav',
    useBrowserFallback: !audioBase64
  };
  if (audioBase64) {
    const incomingBytes = audioBase64.length;
    if (incomingBytes <= TTS_CACHE_MAX_BYTES) {
      evictTtsCacheIfNeeded(incomingBytes);
      ttsCache.set(cacheKey, result);
      ttsCacheBytes += incomingBytes;
    }
  }
  return result;
}

export async function translateWithMayura({ input, sourceLanguageCode = 'auto', targetLanguageCode = 'en-IN' }) {
  const targetLang = getLanguageByCode(targetLanguageCode);
  const apiKey = getApiKey();

  const cleanInput = String(input || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[*_`#]+/g, '')
    .trim()
    .slice(0, 1000);

  if (!apiKey) {
    return {
      mode: 'demo',
      product: 'Mayura / Sarvam Translate',
      model: 'mayura:v1',
      sourceLanguageCode,
      targetLanguageCode: targetLang.code,
      translatedText: `[${targetLang.name} preview] ${cleanInput}`,
      note: 'Demo mode active — add SARVAM_API_KEY in .env for live Mayura translation.'
    };
  }

  const response = await fetchWithRetry(`${SARVAM_BASE_URL}/translate`, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'mayura:v1',
      input: cleanInput,
      source_language_code: sourceLanguageCode || 'auto',
      target_language_code: targetLang.code,
      mode: 'code-mixed'
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Mayura Translate API error (${response.status}): ${errText.slice(0, 240)}`);
  }

  const data = await response.json();
  return {
    mode: 'live',
    product: 'Mayura / Sarvam Translate',
    model: 'mayura:v1',
    sourceLanguageCode: data?.source_language_code || sourceLanguageCode,
    targetLanguageCode: targetLang.code,
    translatedText: data?.translated_text || ''
  };
}
