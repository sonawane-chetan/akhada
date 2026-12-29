import {
  EXERCISES,
  getExerciseConfig,
  getSketchfabEmbedUrl,
  drawSkeleton,
  evaluateLandmarks,
  buildSimulatedFrame,
  loadMediaPipePose
} from './pose.js?v=9';

const KEYS = {
  logs: 'akhada_logs_v2',
  profile: 'akhada_profile_v2',
  auth: 'akhada_auth_v2',
  plan: 'akhada_plan_v2',
  playlists: 'akhada_playlists_v2',
  setsCount: 'akhada_camera_sets_v2',
  runs: 'akhada_runs_v2',
  water: 'akhada_water_v2',
  weights: 'akhada_weights_v2',
  prs: 'akhada_prs_v2',
  mealLog: 'akhada_meal_log_v3'
};

const SAMPLE_PROMPTS = {
  workout: 'Aaj 3 set 12kg dumbbell curl aur 3 set incline press kiye. Left shoulder thoda tight lag raha hai.',
  diet: 'Lunch mein 2 roti, 1 katori dal tadka, 100g paneer bhurji aur dahi khaya. Din bhar ka protein kaisa hai?',
  fresh: 'Poori energy hai aaj! 4 set barbell squats 60kg complete kiye, kal achhi 8 ghante neend li.'
};

const RECOMMENDATION_LABELS = {
  push_heavier: 'Push Heavier (+2.5kg or +1 clean rep)',
  maintain: 'Maintain Load (Lock in form & volume)',
  deload: 'Deload (Drop load 15–20% & mobilize)',
  rest_day: 'Rest Day (Recover, walk & hydrate)'
};

const state = {
  languages: [],
  currentLanguage: 'hi-IN',
  lastReply: '',
  history: [],
  buddyHistory: [],
  logs: [],
  profile: null,
  plan: null,
  authTab: 'signin',
  formMode: 'gym',
  selectedExercise: 'Squats',
  stageMode: 'model3d',
  loadedModelUid: '',
  activeMealDay: 'today',
  activeTrainedWeek: 'this',
  cameraSets: 0,
  // Pose tracking
  poseRunning: false,
  simRunning: false,
  poseStartToken: 0,
  poseStream: null,
  poseLandmarker: null,
  rafId: null,
  setStartTime: 0,
  setTimerInterval: null,
  repCount: 0,
  repStage: 'up',
  mistakes: new Set(),
  lastSnapshot: {},
  lastFormAnalysis: '',
  // Timer
  timerPreset: 90,
  timerRemaining: 90,
  timerInterval: null,
  // Audio beat
  beatInterval: null,
  audioCtx: null,
  currentBpm: 142
};

const el = (id) => document.getElementById(id);

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

function calcAge(dob) {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age > 0 ? age : null;
}

function calcBmi(weightKg, heightCm) {
  const w = Number(weightKg);
  const h = Number(heightCm) / 100;
  if (!w || !h) return null;
  return (w / (h * h)).toFixed(1);
}

// ========== NAVIGATION (PC + Mobile) WITH SMOOTH SLIDING PILL ==========
function moveSlider(sliderEl, activeBtn) {
  if (!sliderEl || !activeBtn || activeBtn.offsetWidth === 0) return;
  sliderEl.style.width = `${activeBtn.offsetWidth}px`;
  sliderEl.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
}

function positionNavSliders() {
  moveSlider(el('navSlider'), document.querySelector('.nav-btn.active'));
  moveSlider(el('mnavSlider'), document.querySelector('.mnav-btn.active'));
}

window.addEventListener('resize', positionNavSliders);

function switchView(viewName) {
  if (viewName !== 'formcheck' && (state.poseRunning || state.simRunning)) {
    stopCameraOrSim(true);
  }
  micStartToken += 1;
  if (activeRecorder) {
    micAborted = true;
    try { activeRecorder.stop(); } catch {}
  }
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn, .mnav-btn').forEach((b) => b.classList.remove('active'));
  const target = el(`view-${viewName}`);
  const deskBtn = document.querySelector(`.nav-btn[data-view="${viewName}"]`);
  const mobBtn = document.querySelector(`.mnav-btn[data-view="${viewName}"]`);
  if (target) target.classList.add('active');
  if (deskBtn) deskBtn.classList.add('active');
  if (mobBtn) mobBtn.classList.add('active');
  requestAnimationFrame(positionNavSliders);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('.nav-btn, .mnav-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});
document.querySelectorAll('[data-goto]').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.goto));
});

// ========== AUTH & PROFILE ==========
function updateProfileUI() {
  const p = state.profile;
  const authLabel = el('authLabel');
  const authAvatar = el('authAvatar');

  if (p?.name) {
    const first = p.name.split(' ')[0];
    if (authLabel) authLabel.textContent = first;
    if (authAvatar) authAvatar.textContent = first[0].toUpperCase();
    el('heroGreeting').textContent = `Let's train, ${first}!`;
    const age = calcAge(p.dob) || '—';
    const bmi = calcBmi(p.weightKg, p.heightCm) || '—';
    const w = Number(p.weightKg) || 70;
    const cals = p.goal === 'fat_loss' ? Math.max(1500, Math.round(w * 24)) : Math.round(w * 32);
    const prot = Math.round(w * 1.6);

    const goalLabels = { fat_loss: 'Fat Loss', muscle_gain: 'Muscle', strength: 'Strength', stay_fit: 'Stay Fit' };
    el('miniAge').textContent = age;
    el('miniBmi').textContent = bmi;
    el('miniGoal').textContent = goalLabels[p.goal] || 'Muscle';
    el('kpiCalories').textContent = cals;
    el('kpiProtein').textContent = `${prot}g`;
    el('planProfileSummary').textContent = `${p.name} · Age ${age} · ${p.weightKg}kg · ${p.heightCm}cm (BMI ${bmi}) · ${p.workoutMode.toUpperCase()} · ${p.dietType.toUpperCase()}`;

    el('profName').value = p.name || '';
    el('profEmail').value = p.email || '';
    el('profDob').value = p.dob || '';
    el('profWeight').value = p.weightKg || '';
    el('profHeight').value = p.heightCm || '';
    el('profGoal').value = p.goal || 'muscle_gain';
    el('profMode').value = p.workoutMode || 'gym';
    el('profDiet').value = p.dietType || 'veg';
    if (el('logoutBtn')) el('logoutBtn').classList.remove('hidden');
    if (el('bannerLogoutBtn')) el('bannerLogoutBtn').classList.remove('hidden');
    updateLiveProfileCalc();
  } else {
    if (authLabel) authLabel.textContent = 'Sign In';
    if (authAvatar) authAvatar.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"></circle><path d="M5 20c1.5-4 12.5-4 14 0"></path></svg>';
    if (el('miniAge')) el('miniAge').textContent = '—';
    if (el('miniBmi')) el('miniBmi').textContent = '—';
    if (el('miniGoal')) el('miniGoal').textContent = 'Muscle';
    if (el('kpiCalories')) el('kpiCalories').textContent = '—';
    if (el('kpiProtein')) el('kpiProtein').textContent = '—';
    if (el('planProfileSummary')) el('planProfileSummary').textContent = 'Complete your Profile for exact calories, protein, and exercises.';
    if (el('logoutBtn')) el('logoutBtn').classList.add('hidden');
    if (el('bannerLogoutBtn')) el('bannerLogoutBtn').classList.add('hidden');
  }

  // Sync Home/Gym segmented buttons
  const mode = p?.workoutMode || state.formMode || 'gym';
  document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  el('planMode').textContent = mode === 'home' ? 'Home' : mode === 'sports' ? 'Sports' : 'Gym';
}

function updateLiveProfileCalc() {
  const age = calcAge(el('profDob').value);
  const w = Number(el('profWeight').value);
  const h = Number(el('profHeight').value);
  const validW = Number.isFinite(w) && w >= 25 && w <= 250;
  const validH = Number.isFinite(h) && h >= 100 && h <= 240;
  const bmi = validW && validH ? calcBmi(w, h) : null;
  const goal = el('profGoal').value;

  el('calcAge').textContent = age && age >= 10 && age <= 100 ? `${age} yrs` : '—';
  el('calcBmi').textContent = bmi || '—';
  el('calcCals').textContent = validW ? `${goal === 'fat_loss' ? Math.max(1500, Math.round(w * 24)) : Math.round(w * 32)} kcal` : '—';
  el('calcProt').textContent = validW ? `${Math.round(w * 1.6)}g` : '—';
}

['profDob', 'profWeight', 'profHeight', 'profGoal'].forEach((id) => {
  el(id).addEventListener('input', updateLiveProfileCalc);
});

el('authNavBtn').addEventListener('click', () => {
  if (state.profile?.email) {
    switchView('profile');
  } else {
    el('authDialog').showModal();
  }
});

el('closeAuthBtn').addEventListener('click', () => el('authDialog').close());

document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    state.authTab = tab.dataset.authTab;
    document.querySelectorAll('[data-auth-tab]').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    el('authNameWrap').style.display = state.authTab === 'signup' ? 'grid' : 'none';
    el('authTitle').textContent = state.authTab === 'signup' ? 'Create Your Akhada Account' : 'Sign In to Your Training Space';
  });
});

el('authForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = el('authEmail').value.trim();
  const name = el('authName').value.trim() || state.profile?.name || email.split('@')[0];
  state.profile = {
    name,
    email,
    dob: state.profile?.dob || '2003-01-15',
    weightKg: state.profile?.weightKg || 70,
    heightCm: state.profile?.heightCm || 174,
    goal: state.profile?.goal || 'muscle_gain',
    workoutMode: state.profile?.workoutMode || 'gym',
    dietType: state.profile?.dietType || 'veg',
    age: calcAge(state.profile?.dob || '2003-01-15')
  };
  writeJSON(KEYS.auth, { email, signedIn: true });
  writeJSON(KEYS.profile, state.profile);
  updateProfileUI();
  el('authDialog').close();
  switchView('profile');
  activatePanelTab('data-prof-tab', 'profPane-', 'edit');
  el('profileStatus').textContent = 'Signed in! Confirm your DOB, weight & height below to build your custom plan.';
});

el('profileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  state.profile = {
    name: el('profName').value.trim(),
    email: el('profEmail').value.trim(),
    dob: el('profDob').value,
    age: calcAge(el('profDob').value),
    weightKg: Number(el('profWeight').value),
    heightCm: Number(el('profHeight').value),
    goal: el('profGoal').value,
    workoutMode: el('profMode').value,
    dietType: el('profDiet').value
  };
  state.formMode = state.profile.workoutMode;
  writeJSON(KEYS.profile, state.profile);
  updateProfileUI();
  updateHealthAndCardioUI();
  renderProfileDashboard();
  renderExercises();
  el('profileStatus').textContent = 'Profile saved! Generating your tailored fit & desi diet plan…';
  await generatePlan();
  switchView('plan');
});

function performLogout() {
  const keysToRemove = [
    KEYS.auth, KEYS.profile, KEYS.plan, KEYS.logs, KEYS.runs,
    KEYS.water, KEYS.weights, KEYS.prs, KEYS.setsCount, KEYS.mealLog, KEYS.playlists,
    'akhada_voice_v2'
  ];
  keysToRemove.forEach((k) => localStorage.removeItem(k));
  stopCameraOrSim(true);
  stopRestTimer();
  if (state.beatInterval) {
    clearInterval(state.beatInterval);
    state.beatInterval = null;
    if (el('beatToggleBtn')) el('beatToggleBtn').textContent = 'Play Built-in Beat';
  }
  if (state.audioCtx && typeof state.audioCtx.close === 'function') {
    state.audioCtx.close().catch(() => {});
    state.audioCtx = null;
  }
  if (runWatchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(runWatchId);
    runWatchId = null;
  }
  clearInterval(runTimerId);
  runTimerId = null;
  speakToken += 1;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  for (const id of ['ttsAudio', 'formAudio', 'buddyAudio']) {
    const a = el(id);
    if (a) { try { a.pause(); a.src = ''; a.classList.add('hidden'); } catch {} }
  }
  micStartToken += 1;
  if (activeRecorder) {
    micAborted = true;
    try { activeRecorder.stop(); } catch {}
  }
  state.profile = null;
  state.plan = null;
  state.logs = [];
  state.history = [];
  state.buddyHistory = [];
  state.lastReply = '';
  state.lastFormAnalysis = '';
  state.cameraSets = 0;
  el('kpiSets').textContent = '0';
  el('coachCard')?.classList.add('hidden');
  el('formAnalysisCard')?.classList.add('hidden');
  if (el('buddyMessages')) el('buddyMessages').textContent = '';
  el('profileForm')?.reset();
  el('heroGreeting').textContent = 'Ready to train, Champion?';
  el('planOverviewBanner')?.classList.add('hidden');
  updateLiveProfileCalc();
  updateProfileUI();
  updateHealthAndCardioUI();
  renderLogs();
  renderAnalytics();
  renderProfileDashboard();
  renderMealTracker();
  renderSavedPlaylists();
  el('profileStatus').textContent = 'Signed out cleanly. Local session data cleared.';
}

el('logoutBtn').addEventListener('click', performLogout);
el('bannerLogoutBtn')?.addEventListener('click', performLogout);

document.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    state.formMode = mode;
    if (state.profile) {
      state.profile.workoutMode = mode;
      writeJSON(KEYS.profile, state.profile);
    }
    updateProfileUI();
    renderExercises();
  });
});

// ========== FIT & DIET PLAN ==========
let activePlanDay = 'all';

const MEAL_CATS = [
  { key: 'Breakfast', dotClass: 'mg-breakfast' },
  { key: 'Lunch', dotClass: 'mg-lunch' },
  { key: 'Dinner', dotClass: 'mg-dinner' },
  { key: 'Snacks', dotClass: 'mg-snacks' }
];

const DESI_MEAL_PRESETS = [
  { cat: 'Breakfast', name: 'Moong Dal Chilla & Mint Chutney', serving: '2 chillas · 220 g', kcal: 310, p: 18, c: 38, f: 7, fib: 8 },
  { cat: 'Breakfast', name: 'Poha with Peanuts & Sprouts', serving: '1 bowl · 240 g', kcal: 330, p: 12, c: 46, f: 10, fib: 6 },
  { cat: 'Lunch', name: 'Paneer Bhurji & 2 Multigrain Roti', serving: '1 plate · 340 g', kcal: 520, p: 34, c: 44, f: 20, fib: 9 },
  { cat: 'Lunch', name: 'Tandoori Chicken & Jeera Rice Bowl', serving: '1 bowl · 380 g', kcal: 560, p: 46, c: 52, f: 16, fib: 5 },
  { cat: 'Dinner', name: 'Dal Tadka, Soya Chunks & Brown Rice', serving: '1 bowl · 360 g', kcal: 490, p: 32, c: 58, f: 11, fib: 10 },
  { cat: 'Breakfast', name: 'Masala Egg Bhurji & Toast', serving: '3 eggs · 210 g', kcal: 360, p: 24, c: 26, f: 17, fib: 4 },
  { cat: 'Snacks', name: 'Roasted Sattu & Banana Shake', serving: '1 glass · 350 ml', kcal: 280, p: 16, c: 42, f: 5, fib: 7 },
  { cat: 'Snacks', name: 'Curd, Roasted Chana & Almonds', serving: '1 bowl · 180 g', kcal: 240, p: 14, c: 24, f: 9, fib: 6 }
];

function getDishThumbSvg(dishName = '') {
  const n = dishName.toLowerCase();
  if (/shake|sattu|lassi|smoothie|milk|buttermilk/.test(n)) {
    return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="60" height="60" fill="#1d1411"/>
      <circle cx="30" cy="30" r="24" fill="rgba(225,29,46,0.12)"/>
      <path d="M21 18h18l-2.5 29a3 3 0 0 1-3 2.7h-7a3 3 0 0 1-3-2.7L21 18z" fill="#e5c199"/>
      <path d="M21.8 25h16.4l-1.9 22a2.2 2.2 0 0 1-2.2 2h-8.2a2.2 2.2 0 0 1-2.2-2l-1.9-22z" fill="#d99452"/>
      <ellipse cx="30" cy="18" rx="9" ry="2.6" fill="#fff5e6"/>
      <path d="M35 19l4-9" stroke="#e11d2e" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`;
  }
  if (/egg|anda|omelette|chicken|fish|tandoori|tikka/.test(n)) {
    return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="60" height="60" fill="#1d1113"/>
      <circle cx="30" cy="32" r="21" fill="#27272f" stroke="#3f3f46" stroke-width="1.5"/>
      <ellipse cx="26" cy="30" rx="10" ry="7.5" fill="#d94f30"/>
      <ellipse cx="36" cy="35" rx="8" ry="6" fill="#e8743b"/>
      <path d="M18 39c3 2 7 2 10 0" stroke="#22c55e" stroke-width="3" stroke-linecap="round"/>
      <circle cx="24" cy="28" r="2.2" fill="#fcd34d"/>
      <circle cx="38" cy="33" r="1.8" fill="#fef3c7"/>
    </svg>`;
  }
  if (/paneer|bhurji|tofu|roti|paratha|chilla/.test(n)) {
    return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="60" height="60" fill="#1c1811"/>
      <circle cx="30" cy="31" r="21" fill="#27272f" stroke="#3f3f46" stroke-width="1.5"/>
      <ellipse cx="26" cy="34" rx="12" ry="9" fill="#d9a15b"/>
      <circle cx="24" cy="31" r="2" fill="#8b5a2b" opacity="0.5"/>
      <circle cx="29" cy="36" r="1.6" fill="#8b5a2b" opacity="0.45"/>
      <circle cx="38" cy="27" r="7" fill="#fef3c7"/>
      <circle cx="36" cy="26" r="2" fill="#22c55e"/>
      <circle cx="40" cy="28" r="1.8" fill="#e11d2e"/>
    </svg>`;
  }
  if (/dal|rajma|chana|soya|khichdi|sambar|kadhi|curry|bowl/.test(n)) {
    return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="60" height="60" fill="#181211"/>
      <path d="M12 29h36c0 12-7.5 19-18 19S12 41 12 29z" fill="#2b2b34" stroke="#52525b" stroke-width="1.4"/>
      <ellipse cx="30" cy="29" rx="18" ry="6.5" fill="#e58e26"/>
      <ellipse cx="30" cy="29" rx="13" ry="3.8" fill="#f6b93b"/>
      <circle cx="25" cy="29" r="1.8" fill="#e11d2e"/>
      <circle cx="34" cy="28.5" r="2" fill="#22c55e"/>
      <circle cx="30" cy="30.5" r="1.4" fill="#fafafa"/>
    </svg>`;
  }
  if (/curd|dahi|makhana|almond|nut|sprout|fruit|banana/.test(n)) {
    return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="60" height="60" fill="#131a16"/>
      <path d="M13 30h34c0 11-7 18-17 18s-17-7-17-18z" fill="#27272f" stroke="#52525b" stroke-width="1.4"/>
      <ellipse cx="30" cy="30" rx="17" ry="6" fill="#f4f4f5"/>
      <circle cx="24" cy="29" r="2.6" fill="#d97706"/>
      <circle cx="31" cy="27.5" r="2.5" fill="#a16207"/>
      <circle cx="36" cy="30.5" r="2.4" fill="#22c55e"/>
      <circle cx="28" cy="32" r="1.8" fill="#e11d2e"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="60" height="60" fill="#171412"/>
    <path d="M12 30h36c0 11-7.5 18-18 18S12 41 12 30z" fill="#27272f" stroke="#52525b" stroke-width="1.4"/>
    <ellipse cx="30" cy="30" rx="18" ry="6" fill="#f5c542"/>
    <circle cx="23" cy="29.5" r="2.2" fill="#22c55e"/>
    <circle cx="31" cy="28" r="2.4" fill="#b45309"/>
    <circle cx="37" cy="30.5" r="2.1" fill="#e11d2e"/>
    <circle cx="28" cy="32" r="1.6" fill="#fef3c7"/>
  </svg>`;
}

function getDefaultMealLog(dietType = 'veg') {
  const isNonVeg = dietType === 'non_veg';
  const isEgg = dietType === 'egg';
  const b1 = isEgg || isNonVeg
    ? { id: 'def-b1', name: 'Masala Egg Bhurji & Toast', serving: '3 eggs · 210 g', kcal: 360, p: 24, c: 26, f: 17, fib: 4, qty: 1 }
    : { id: 'def-b1', name: 'Moong Dal Chilla & Mint Chutney', serving: '2 chillas · 220 g', kcal: 310, p: 18, c: 38, f: 7, fib: 8, qty: 1 };
  const l1 = isNonVeg
    ? { id: 'def-l1', name: 'Tandoori Chicken & Jeera Rice Bowl', serving: '1 bowl · 380 g', kcal: 560, p: 46, c: 52, f: 16, fib: 5, qty: 1 }
    : { id: 'def-l1', name: 'Paneer Bhurji & 2 Multigrain Roti', serving: '1 plate · 340 g', kcal: 520, p: 34, c: 44, f: 20, fib: 9, qty: 1 };
  return {
    yesterday: {
      Breakfast: [{ id: 'y-b1', name: 'Poha with Peanuts & Sprouts', serving: '1 bowl · 240 g', kcal: 330, p: 12, c: 46, f: 10, fib: 6, qty: 1 }],
      Lunch: [{ id: 'y-l1', name: 'Rajma Chawal & Cucumber Raita', serving: '1 bowl · 380 g', kcal: 510, p: 22, c: 74, f: 12, fib: 13, qty: 1 }],
      Dinner: [{ id: 'y-d1', name: 'Dal Tadka, Soya Chunks & Brown Rice', serving: '1 bowl · 360 g', kcal: 490, p: 32, c: 58, f: 11, fib: 10, qty: 1 }],
      Snacks: [{ id: 'y-s1', name: 'Roasted Makhana & Masala Chaas', serving: '1 bowl + 1 glass', kcal: 190, p: 8, c: 26, f: 5, fib: 4, qty: 1 }]
    },
    today: {
      Breakfast: [
        b1,
        { id: 'def-b2', name: 'Roasted Sattu & Banana Shake', serving: '1 glass · 350 ml', kcal: 280, p: 16, c: 42, f: 5, fib: 7, qty: 1 }
      ],
      Lunch: [l1],
      Dinner: [],
      Snacks: [
        { id: 'def-s1', name: 'Curd, Roasted Chana & Almonds', serving: '1 bowl · 180 g', kcal: 240, p: 14, c: 24, f: 9, fib: 6, qty: 1 }
      ]
    },
    tomorrow: {
      Breakfast: [{ id: 't-b1', name: 'Besan Chilla & Hung Curd', serving: '2 chillas · 230 g', kcal: 340, p: 19, c: 36, f: 11, fib: 7, qty: 1 }],
      Lunch: [{ id: 't-l1', name: 'Chole, 2 Tandoori Roti & Salad', serving: '1 plate · 360 g', kcal: 530, p: 24, c: 68, f: 16, fib: 14, qty: 1 }],
      Dinner: [],
      Snacks: [{ id: 't-s1', name: 'Sprouted Moong Chaat & Nimbu Pani', serving: '1 bowl · 200 g', kcal: 210, p: 13, c: 32, f: 3, fib: 9, qty: 1 }]
    }
  };
}

function getMealLog() {
  const saved = readJSON(KEYS.mealLog, null);
  if (saved && saved.today && saved.yesterday && saved.tomorrow) return saved;
  const fresh = getDefaultMealLog(state.profile?.dietType || 'veg');
  writeJSON(KEYS.mealLog, fresh);
  return fresh;
}

function openAddMealDrawer(defaultCat = 'Breakfast') {
  const drawer = el('addMealDrawer');
  if (!drawer) return;
  drawer.classList.remove('hidden');
  if (el('addMealCat')) el('addMealCat').value = defaultCat;
  el('addMealName')?.focus();
}

function renderMealPresets() {
  const wrap = el('addMealPresets');
  if (!wrap) return;
  wrap.textContent = '';
  DESI_MEAL_PRESETS.slice(0, 6).forEach((preset) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'quick-pill';
    b.style.padding = '0.24rem 0.65rem';
    b.style.fontSize = '0.72rem';
    b.textContent = preset.name.split('&')[0].trim();
    b.addEventListener('click', () => {
      el('addMealCat').value = preset.cat;
      el('addMealName').value = preset.name;
      el('addMealServing').value = preset.serving;
      el('addMealCals').value = preset.kcal;
      el('addMealP').value = preset.p;
      el('addMealC').value = preset.c;
      el('addMealF').value = preset.f;
      el('addMealFib').value = preset.fib;
    });
    wrap.appendChild(b);
  });
}

function renderMealTracker() {
  const dietEl = el('dietPlanList');
  if (!dietEl) return;
  const log = getMealLog();
  const dayKey = state.activeMealDay || 'today';
  const dayData = log[dayKey] || { Breakfast: [], Lunch: [], Dinner: [], Snacks: [] };

  const titleMap = { yesterday: "Yesterday's meals", today: "Today's meals", tomorrow: "Tomorrow's meals" };
  if (el('mealsTitle')) el('mealsTitle').textContent = titleMap[dayKey] || "Today's meals";
  document.querySelectorAll('[data-meal-day]').forEach((b) => {
    const active = b.dataset.mealDay === dayKey;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  dietEl.textContent = '';
  let grandTotal = 0;

  for (const cat of MEAL_CATS) {
    const items = Array.isArray(dayData[cat.key]) ? dayData[cat.key] : [];
    const catKcal = items.reduce((sum, it) => sum + Math.round((Number(it.kcal) || 0) * (Number(it.qty) || 1)), 0);
    grandTotal += catKcal;

    const group = document.createElement('div');
    group.className = 'meal-group';

    const head = document.createElement('div');
    head.className = 'meal-group-head';
    head.innerHTML = `<span class="meal-group-label"><i class="mg-dot ${cat.dotClass}"></i>${cat.key}</span><span class="meal-group-kcal">${catKcal} kcal</span>`;
    group.appendChild(head);

    if (items.length === 0) {
      const emptyBtn = document.createElement('button');
      emptyBtn.type = 'button';
      emptyBtn.className = 'meal-empty-box';
      emptyBtn.innerHTML = `<span class="meal-empty-plus" aria-hidden="true">+</span><div><strong>Nothing logged yet</strong><span>Ask Amit Bhai for an idea.</span></div>`;
      emptyBtn.addEventListener('click', () => openAddMealDrawer(cat.key));
      group.appendChild(emptyBtn);
    } else {
      const list = document.createElement('div');
      list.className = 'meal-item-list';

      items.forEach((item, idx) => {
        const qty = Math.max(1, Number(item.qty) || 1);
        const kcal = Math.round((Number(item.kcal) || 0) * qty);
        const p = Math.round((Number(item.p) || 0) * qty);
        const c = Math.round((Number(item.c) || 0) * qty);
        const f = Math.round((Number(item.f) || 0) * qty);
        const fib = Math.round((Number(item.fib) || 0) * qty);

        const row = document.createElement('div');
        row.className = 'meal-row-card';

        const thumb = document.createElement('div');
        thumb.className = 'meal-thumb';
        thumb.innerHTML = getDishThumbSvg(item.name);

        const info = document.createElement('div');
        info.className = 'meal-info';
        const h4 = document.createElement('h4');
        h4.textContent = item.name;
        const srv = document.createElement('span');
        srv.className = 'meal-serving';
        srv.textContent = item.serving || '1 serving';
        const macros = document.createElement('div');
        macros.className = 'meal-macros';
        macros.innerHTML = `<span class="m-p">${p}P</span><span class="m-c">${c}C</span><span class="m-f">${f}F</span><span class="m-fib">${fib} fibre</span>`;
        info.append(h4, srv, macros);

        const right = document.createElement('div');
        right.className = 'meal-right';
        const kcalNum = document.createElement('span');
        kcalNum.className = 'meal-kcal-num';
        kcalNum.textContent = String(kcal);

        const stepper = document.createElement('div');
        stepper.className = 'meal-stepper';
        const minusBtn = document.createElement('button');
        minusBtn.type = 'button';
        minusBtn.className = 'step-btn';
        minusBtn.setAttribute('aria-label', `Decrease servings of ${item.name}`);
        minusBtn.textContent = '−';
        minusBtn.addEventListener('click', () => {
          const curLog = getMealLog();
          const arr = curLog[dayKey]?.[cat.key];
          if (!arr || !arr[idx]) return;
          if ((arr[idx].qty || 1) <= 1) arr.splice(idx, 1);
          else arr[idx].qty = (arr[idx].qty || 1) - 1;
          writeJSON(KEYS.mealLog, curLog);
          renderMealTracker();
        });

        const qtySpan = document.createElement('span');
        qtySpan.className = 'step-qty';
        qtySpan.textContent = String(qty);

        const plusBtn = document.createElement('button');
        plusBtn.type = 'button';
        plusBtn.className = 'step-btn step-plus';
        plusBtn.setAttribute('aria-label', `Increase servings of ${item.name}`);
        plusBtn.textContent = '+';
        plusBtn.addEventListener('click', () => {
          const curLog = getMealLog();
          const arr = curLog[dayKey]?.[cat.key];
          if (!arr || !arr[idx]) return;
          arr[idx].qty = (arr[idx].qty || 1) + 1;
          writeJSON(KEYS.mealLog, curLog);
          renderMealTracker();
        });

        stepper.append(minusBtn, qtySpan, plusBtn);
        right.append(kcalNum, stepper);
        row.append(thumb, info, right);
        list.appendChild(row);
      });
      group.appendChild(list);
    }

    dietEl.appendChild(group);
  }

  if (el('mealsTotalKcalPill')) {
    el('mealsTotalKcalPill').textContent = `${grandTotal} kcal`;
  }
}

function mapPlanSlot(label = '') {
  const s = label.toLowerCase();
  if (/break|morning|pre/.test(s)) return 'Breakfast';
  if (/lunch|mid|afternoon/.test(s)) return 'Lunch';
  if (/dinner|night|supper/.test(s)) return 'Dinner';
  return 'Snacks';
}

function truncateOnWord(text, maxLen = 72) {
  const s = String(text || '').trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function renderPlan(plan) {
  if (!plan) return;
  state.plan = plan;
  writeJSON(KEYS.plan, plan);
  const modeNote = plan.mode === 'demo'
    ? ' (Demo Mode template)'
    : plan.mode === 'live-fallback'
      ? ' (Backup template — AI reply could not be parsed)'
      : '';
  el('planOverviewBanner').textContent = `${plan.summary}${modeNote}`;
  el('planOverviewBanner').classList.remove('hidden');
  if (el('planMode')) {
    const m = state.formMode || state.profile?.workoutMode || 'gym';
    el('planMode').textContent = m === 'home' ? 'Home' : m === 'sports' ? 'Sports' : 'Gym';
  }
  el('planCalories').textContent = `${plan.calories} kcal`;
  el('planProtein').textContent = `${plan.proteinGrams}g`;
  el('kpiCalories').textContent = plan.calories;
  el('kpiProtein').textContent = `${plan.proteinGrams}g`;

  const cals = Number(plan.calories) || 2200;
  const protG = Number(plan.proteinGrams) || 110;
  const fatG = Math.max(40, Math.round((cals * 0.25) / 9));
  const carbG = Math.max(80, Math.round((cals - protG * 4 - fatG * 9) / 4));
  const totalG = protG + carbG + fatG;
  if (el('macroBarWrap')) {
    el('macroBarWrap').classList.remove('hidden');
    el('macroProtLabel').textContent = `${protG}g (${Math.round((protG * 400) / cals)}%)`;
    el('macroCarbLabel').textContent = `${carbG}g (${Math.round((carbG * 400) / cals)}%)`;
    el('macroFatLabel').textContent = `${fatG}g (${Math.round((fatG * 900) / cals)}%)`;
    el('macroProtBar').style.width = `${Math.round((protG / totalG) * 100)}%`;
    el('macroCarbBar').style.width = `${Math.round((carbG / totalG) * 100)}%`;
    el('macroFatBar').style.width = `${Math.round((fatG / totalG) * 100)}%`;
  }

  const days = plan.workoutSplit || [];
  const tabsEl = el('planDayTabs');
  if (tabsEl) {
    tabsEl.textContent = '';
    const mkTab = (val, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `quick-pill ${activePlanDay === val ? 'active' : ''}`;
      b.textContent = label;
      b.addEventListener('click', () => { activePlanDay = val; renderPlan(state.plan); });
      return b;
    };
    tabsEl.appendChild(mkTab('all', 'All Days'));
    days.forEach((d, i) => tabsEl.appendChild(mkTab(String(i), `Day ${i + 1}`)));
  }

  const splitEl = el('workoutSplitList');
  splitEl.textContent = '';
  days.forEach((day, idx) => {
    if (activePlanDay !== 'all' && activePlanDay !== String(idx)) return;
    const card = document.createElement('div');
    card.className = 'plan-day';
    const head = document.createElement('div');
    head.className = 'plan-day-head';
    const h3 = document.createElement('h3');
    h3.textContent = day.day;
    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.className = 'quick-pill';
    goBtn.style.padding = '0.22rem 0.65rem';
    goBtn.style.fontSize = '0.7rem';
    goBtn.textContent = 'Form Cam →';
    goBtn.addEventListener('click', () => switchView('formcheck'));
    head.append(h3, goBtn);
    const ul = document.createElement('ul');
    for (const ex of day.exercises || []) {
      const li = document.createElement('li');
      li.textContent = ex;
      ul.appendChild(li);
    }
    card.append(head, ul);
    splitEl.appendChild(card);
  });

  renderMealTracker();
}

function syncPlanMealsToToday(plan) {
  const meals = plan?.dietPlan || [];
  if (!meals.length) return;
  const cals = Number(plan.calories) || 2200;
  const protG = Number(plan.proteinGrams) || 110;
  const fatG = Math.max(40, Math.round((cals * 0.25) / 9));
  const carbG = Math.max(80, Math.round((cals - protG * 4 - fatG * 9) / 4));
  const log = getMealLog();
  const buckets = { Breakfast: [], Lunch: [], Dinner: [], Snacks: [] };
  const slotWeights = { Breakfast: 0.25, Lunch: 0.35, Dinner: 0.28, Snacks: 0.12 };
  const rawSlots = meals.map((m) => mapPlanSlot(m.meal || ''));
  const totalW = rawSlots.reduce((s, slot) => s + (slotWeights[slot] || 0.25), 0);

  meals.forEach((m, idx) => {
    const slot = rawSlots[idx];
    const ratio = (slotWeights[slot] || 0.25) / Math.max(0.01, totalW);
    buckets[slot].push({
      id: `plan-${Date.now()}-${idx}`,
      name: truncateOnWord(m.items || m.meal || 'Desi Meal', 72),
      serving: m.meal || '1 serving',
      kcal: Math.round((cals * ratio) / 10) * 10,
      p: Math.round(protG * ratio),
      c: Math.round(carbG * ratio),
      f: Math.round(fatG * ratio),
      fib: slot === 'Snacks' ? 4 : 7,
      qty: 1
    });
  });
  log.today = buckets;
  state.activeMealDay = 'today';
  writeJSON(KEYS.mealLog, log);
}

document.querySelectorAll('[data-meal-day]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeMealDay = btn.dataset.mealDay;
    renderMealTracker();
  });
});

el('addMealOpenBtn')?.addEventListener('click', () => openAddMealDrawer('Breakfast'));
el('addMealCancelBtn')?.addEventListener('click', () => el('addMealDrawer')?.classList.add('hidden'));
el('askAmitMealBtn')?.addEventListener('click', () => switchView('buddy'));

el('addMealDrawer')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const cat = el('addMealCat').value || 'Breakfast';
  const name = el('addMealName').value.trim();
  const kcal = Number(el('addMealCals').value) || 0;
  if (!name) {
    if (el('addMealName')) {
      el('addMealName').focus();
      el('addMealName').placeholder = 'Enter a meal name first';
    }
    return;
  }
  if (kcal < 0 || kcal > 5000) return;
  const log = getMealLog();
  const dayKey = state.activeMealDay || 'today';
  if (!log[dayKey]) log[dayKey] = { Breakfast: [], Lunch: [], Dinner: [], Snacks: [] };
  if (!Array.isArray(log[dayKey][cat])) log[dayKey][cat] = [];
  log[dayKey][cat].push({
    id: `m-${Date.now()}`,
    name,
    serving: el('addMealServing').value.trim() || '1 serving',
    kcal,
    p: Number(el('addMealP').value) || 0,
    c: Number(el('addMealC').value) || 0,
    f: Number(el('addMealF').value) || 0,
    fib: Number(el('addMealFib').value) || 0,
    qty: 1
  });
  writeJSON(KEYS.mealLog, log);
  e.target.reset();
  el('addMealDrawer').classList.add('hidden');
  renderMealTracker();
});

async function generatePlan() {
  el('generatePlanBtn').disabled = true;
  el('generatePlanBtn').textContent = 'Building Plan…';
  try {
    const base = state.profile || {
      name: 'Athlete',
      age: 22,
      weightKg: 70,
      heightCm: 174,
      goal: 'muscle_gain',
      dietType: 'veg'
    };
    const profile = { ...base, workoutMode: state.formMode || base.workoutMode || 'gym' };
    const res = await fetch('/api/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, languageCode: state.currentLanguage })
    });
    const data = await res.json();
    if (data.ok && data.plan) {
      syncPlanMealsToToday(data.plan);
      renderPlan(data.plan);
    }
  } catch (err) {
    el('planOverviewBanner').textContent = `Could not generate plan: ${err.message}`;
    el('planOverviewBanner').classList.remove('hidden');
  } finally {
    el('generatePlanBtn').disabled = false;
    el('generatePlanBtn').textContent = 'Generate My Plan';
  }
}

el('generatePlanBtn').addEventListener('click', generatePlan);

el('translatePlanBtn').addEventListener('click', async () => {
  if (!state.plan?.summary) return;
  const targetLanguageCode = el('planTranslateSelect').value;
  const cleanSummary = String(state.plan.summary).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/[*_`#]+/g, '').trim();
  el('translatePlanBtn').disabled = true;
  try {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: cleanSummary,
        sourceLanguageCode: 'auto',
        targetLanguageCode
      })
    });
    const data = await res.json();
    if (res.ok && data.ok && data.translation?.translatedText) {
      el('planOverviewBanner').textContent = data.translation.translatedText;
    } else {
      el('planOverviewBanner').textContent = `Translation failed: ${data.error || res.status}`;
    }
  } catch (err) {
    el('planOverviewBanner').textContent = `Translation error: ${err.message}`;
  } finally {
    el('translatePlanBtn').disabled = false;
  }
});

// ========== DASHBOARD VOICE/TEXT COACH ==========
function setStatus(msg) { el('statusText').textContent = msg; }

function renderLogs() {
  const count = state.logs.length;
  el('streakCount').textContent = `${count} ${count === 1 ? 'log' : 'logs'}`;
  el('kpiLogs').textContent = count;
  const list = el('sessionLogList');
  list.textContent = '';
  if (count === 0) {
    const li = document.createElement('li');
    li.className = 'muted empty';
    li.textContent = 'No logs yet today. Start your first set!';
    list.appendChild(li);
    return;
  }
  for (const item of state.logs) {
    const li = document.createElement('li');
    li.className = 'session-item';
    const meta = document.createElement('div');
    meta.className = 'session-meta';
    const mLeft = document.createElement('span');
    mLeft.textContent = `${item.languageCode || 'hi-IN'} · ${item.recommendation || 'logged'}`;
    const mRight = document.createElement('span');
    mRight.textContent = item.time || '';
    meta.append(mLeft, mRight);
    const text = document.createElement('div');
    text.textContent = item.text.length > 90 ? `${item.text.slice(0, 90)}…` : item.text;
    li.append(meta, text);
    list.appendChild(li);
  }
}

function saveLog(entry) {
  state.logs.unshift(entry);
  state.logs = state.logs.slice(0, 20);
  writeJSON(KEYS.logs, state.logs);
  renderLogs();
  renderAnalytics();
}

function renderReadiness(readiness) {
  if (!readiness) return;
  const label = RECOMMENDATION_LABELS[readiness.recommendation] || readiness.recommendation;
  el('readinessRecommendation').textContent = `Next Call: ${label}`;
  const probs = readiness.probabilities || {};
  for (const row of el('probabilityBars').querySelectorAll('.prob-row')) {
    const pct = Math.round(Math.max(0, Math.min(1, Number(probs[row.dataset.key] ?? 0))) * 100);
    row.querySelector('.prob-val').textContent = `${pct}%`;
    row.querySelector('.prob-fill').style.width = `${pct}%`;
  }
  if (readiness.injuryRisk) {
    const riskPct = Math.round(Number(readiness.injuryRisk.yes ?? 0) * 100);
    const alert = el('injuryAlert');
    alert.classList.remove('hidden', 'safe');
    if (readiness.injuryRisk.flagged) {
      alert.textContent = `⚠️ Elevated fatigue/injury risk (${riskPct}%). Warm up carefully or deload.`;
    } else {
      alert.classList.add('safe');
      alert.textContent = `✅ Low injury risk (${riskPct}%). Good to train with crisp form.`;
    }
  }
}

function renderCoach(coach) {
  if (!coach) return;
  state.lastReply = coach.reply || '';
  el('coachCard').classList.remove('hidden');
  el('coachReply').textContent = state.lastReply;
  el('translationBox').classList.add('hidden');
  el('ttsAudio').classList.add('hidden');
}

document.querySelectorAll('[data-sample]').forEach((btn) => {
  btn.addEventListener('click', () => {
    el('logInput').value = SAMPLE_PROMPTS[btn.dataset.sample] || '';
    el('logInput').focus();
  });
});

el('logForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = el('logInput').value.trim();
  if (!message) {
    setStatus('Enter a workout, meal, or recovery note first.');
    return;
  }
  el('submitBtn').disabled = true;
  setStatus('Analyzing your log…');
  try {
    const res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, languageCode: state.currentLanguage, history: state.history })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Error');
    renderCoach(data.coach);
    renderReadiness(data.readiness);
    if (data.coach?.reply) {
      state.history.push({ role: 'user', content: message }, { role: 'assistant', content: data.coach.reply });
      state.history = state.history.slice(-6);
    }
    saveLog({ date: getTodayKey(), text: message, languageCode: state.currentLanguage, recommendation: data.readiness?.recommendation, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    setStatus(data.coach ? `Logged in ${state.currentLanguage}.` : 'Readiness updated — coach note temporarily unavailable.');
  } catch (err) {
    setStatus(`Error: ${err.message}`);
  } finally {
    el('submitBtn').disabled = false;
  }
});

async function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => {
      const s = String(r.result || '');
      resolve(s.includes(',') ? s.split(',')[1] : s);
    };
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

let speakToken = 0;

async function speakText(text, audioEl) {
  const myToken = ++speakToken;
  const savedVoice = readJSON('akhada_voice_v2', {});
  try {
    const res = await fetch('/api/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        languageCode: state.currentLanguage,
        speaker: savedVoice.speaker || 'ashwin_en_sports_energetic',
        model: savedVoice.model || 'bulbul:v4-flash',
        pace: savedVoice.pace || 0.98,
        temperature: savedVoice.temperature ?? 0.65
      })
    });
    const data = await res.json();
    if (myToken !== speakToken) return;
    if (!res.ok) throw new Error(data.error || `Audio failed (${res.status})`);
    if (data.ok && data.speech?.audioBase64) {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      audioEl.src = `data:${data.speech.mimeType || 'audio/wav'};base64,${data.speech.audioBase64}`;
      audioEl.classList.remove('hidden');
      await audioEl.play().catch(() => {});
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = state.currentLanguage;
      if (audioEl?.id === 'buddyAudio') {
        u.onstart = () => setAitSpeaking(true);
        u.onend = () => setAitSpeaking(false);
        u.onerror = () => setAitSpeaking(false);
      }
      if (audioEl?.id === 'formAudio' && el('camStatus')) {
        el('camStatus').textContent = 'Playing browser TTS preview (Demo mode).';
      } else if (audioEl?.id !== 'buddyAudio') {
        setStatus('Playing browser TTS preview (Demo mode).');
      }
      window.speechSynthesis.speak(u);
    }
  } catch (err) {
    if (myToken !== speakToken) return;
    if (audioEl?.id === 'formAudio' && el('camStatus')) {
      el('camStatus').textContent = `Audio error: ${err.message}`;
    } else if (audioEl?.id === 'buddyAudio') {
      appendBuddyBubble('buddy', `Audio error: ${err.message}`);
    } else {
      setStatus(`Audio error: ${err.message}`);
    }
  }
}

el('listenBtn').addEventListener('click', () => state.lastReply && speakText(state.lastReply, el('ttsAudio')));

el('translateBtn').addEventListener('click', async () => {
  if (!state.lastReply) return;
  const targetLanguageCode = el('translateSelect').value;
  el('translateBtn').disabled = true;
  try {
    const srcLang = state.currentLanguage && state.currentLanguage !== targetLanguageCode ? state.currentLanguage : 'auto';
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: state.lastReply, sourceLanguageCode: srcLang, targetLanguageCode })
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      el('translationLabel').textContent = `Translated (${targetLanguageCode})`;
      el('translationText').textContent = data.translation.translatedText;
      el('translationBox').classList.remove('hidden');
    } else {
      setStatus(`Translate error: ${data.error || res.status}`);
    }
  } catch (err) {
    setStatus(`Translate error: ${err.message}`);
  } finally {
    el('translateBtn').disabled = false;
  }
});

// Simple mic recorder reusable for Dashboard + Buddy
let activeRecorder = null;
let micAborted = false;
let micUploading = false;
let micStartToken = 0;
function attachMic(btn, onTranscript, onStatus, endpoint = '/api/voice-log') {
  btn.addEventListener('click', async () => {
    if (micUploading) {
      onStatus?.('Still transcribing previous clip…');
      return;
    }
    if (activeRecorder) {
      activeRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      onStatus?.('Mic unavailable in this browser.');
      return;
    }
    const myStart = ++micStartToken;
    let stream = null;
    try {
      micAborted = false;
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (myStart !== micStartToken) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks = [];
      activeRecorder = rec;
      btn.classList.add('mic-recording');
      btn.setAttribute('aria-pressed', 'true');
      onStatus?.('Listening… click again to stop.');
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onerror = () => {
        activeRecorder = null;
        micAborted = false;
        btn.classList.remove('mic-recording');
        btn.setAttribute('aria-pressed', 'false');
        stream?.getTracks().forEach((t) => t.stop());
        onStatus?.('Microphone error — please try again.');
      };
      rec.onstop = async () => {
        const wasAborted = micAborted;
        micAborted = false;
        activeRecorder = null;
        btn.classList.remove('mic-recording');
        btn.setAttribute('aria-pressed', 'false');
        stream?.getTracks().forEach((t) => t.stop());
        if (wasAborted) return;
        if (!chunks.length) {
          onStatus?.('No audio captured — hold or speak a bit longer.');
          return;
        }
        micUploading = true;
        onStatus?.('Transcribing voice…');
        try {
          const audioBase64 = await blobToBase64(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType: rec.mimeType || 'audio/webm', languageCode: state.currentLanguage })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
          if (data.ok && data.stt?.transcript) {
            onTranscript(data.stt.transcript, data);
          } else {
            onStatus?.('Could not hear clearly — try again.');
          }
        } catch (err) {
          onStatus?.(`Mic error: ${err.message}`);
        } finally {
          micUploading = false;
        }
      };
      rec.start();
    } catch (err) {
      stream?.getTracks().forEach((t) => t.stop());
      activeRecorder = null;
      btn.classList.remove('mic-recording');
      btn.setAttribute('aria-pressed', 'false');
      onStatus?.(`Mic blocked: ${err.message}`);
    }
  });
}

attachMic(
  el('micBtn'),
  (transcript, data) => {
    el('logInput').value = transcript;
    renderCoach(data.coach);
    renderReadiness(data.readiness);
    saveLog({ date: getTodayKey(), text: transcript, languageCode: state.currentLanguage, recommendation: data.readiness?.recommendation, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    setStatus(data.coach ? 'Voice log analyzed!' : 'Transcribed — coach note temporarily unavailable.');
  },
  setStatus,
  '/api/voice-log'
);

// ========== REST TIMER ==========
function updateTimer() {
  el('timerDisplay').textContent = `${String(Math.floor(state.timerRemaining / 60)).padStart(2, '0')}:${String(state.timerRemaining % 60).padStart(2, '0')}`;
}
function stopRestTimer() {
  clearInterval(state.timerInterval);
  state.timerInterval = null;
  el('timerToggleBtn').textContent = 'Start';
}
document.querySelectorAll('.timer-preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    stopRestTimer();
    document.querySelectorAll('.timer-preset').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.timerPreset = Number(btn.dataset.seconds) || 90;
    state.timerRemaining = state.timerPreset;
    updateTimer();
  });
});
el('timerToggleBtn').addEventListener('click', () => {
  if (state.timerInterval) return stopRestTimer();
  if (state.timerRemaining <= 0) state.timerRemaining = state.timerPreset;
  el('timerToggleBtn').textContent = 'Pause';
  state.timerInterval = setInterval(() => {
    state.timerRemaining -= 1;
    updateTimer();
    if (state.timerRemaining <= 0) {
      stopRestTimer();
      setStatus('Rest complete — hit your next set!');
    }
  }, 1000);
});
el('timerResetBtn').addEventListener('click', () => {
  stopRestTimer();
  state.timerRemaining = state.timerPreset;
  updateTimer();
});

// ========== LIVE CAMERA FORM CHECK ==========
function updateModel3D() {
  const cfg = getExerciseConfig(state.selectedExercise);
  const titleEl = el('model3dTitle');
  const cueEl = el('model3dCue');
  const frameEl = el('model3dFrame');
  if (titleEl) titleEl.textContent = cfg.label;
  if (cueEl) cueEl.textContent = cfg.cue;
  if (frameEl && state.stageMode === 'model3d' && cfg.model3d && cfg.model3d !== state.loadedModelUid) {
    state.loadedModelUid = cfg.model3d;
    frameEl.src = getSketchfabEmbedUrl(cfg.model3d);
  }
}

function setStageMode(mode) {
  state.stageMode = mode;
  document.querySelectorAll('[data-stage-mode]').forEach((b) => b.classList.toggle('active', b.dataset.stageMode === mode));
  const frame = el('model3dFrame');
  const cueBar = el('model3dCueBar');
  const hint = el('poseOverlayHint');
  const hudTop = el('hudTop');

  const dragHint = document.querySelector('.stage-drag-hint');

  if (mode === 'model3d') {
    stopCameraOrSim(true);
    if (frame) frame.classList.remove('hidden');
    if (cueBar) cueBar.classList.remove('hidden');
    if (dragHint) dragHint.classList.remove('hidden');
    if (hint) hint.classList.add('hidden');
    if (hudTop) hudTop.classList.add('hidden');
    updateModel3D();
  } else {
    if (frame) frame.classList.add('hidden');
    if (cueBar) cueBar.classList.add('hidden');
    if (dragHint) dragHint.classList.add('hidden');
    if (hudTop) hudTop.classList.remove('hidden');
    if (hint && !state.poseRunning && !state.simRunning) hint.classList.remove('hidden');
  }
}

document.querySelectorAll('[data-stage-mode]').forEach((btn) => {
  btn.addEventListener('click', () => setStageMode(btn.dataset.stageMode));
});

function renderExercises() {
  const strip = el('exerciseStrip');
  strip.textContent = '';
  const list = EXERCISES[state.formMode] || EXERCISES.gym;
  if (!list.some((x) => x.id === state.selectedExercise)) {
    state.selectedExercise = list[0].id;
  }
  for (const item of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `quick-pill ${item.id === state.selectedExercise ? 'active' : ''}`;
    b.textContent = item.label;
    if (item.sport) b.title = `Builds: ${item.sport}`;
    b.addEventListener('click', () => {
      state.selectedExercise = item.id;
      el('activeExerciseTitle').textContent = item.id;
      if (state.simRunning || state.poseRunning) resetSetCounters();
      renderExercises();
    });
    strip.appendChild(b);
  }
  el('activeExerciseTitle').textContent = state.selectedExercise;
  document.querySelectorAll('[data-form-mode]').forEach((b) => b.classList.toggle('active', b.dataset.formMode === state.formMode));
  updateModel3D();
}

document.querySelectorAll('[data-form-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.formMode = btn.dataset.formMode;
    renderExercises();
  });
});

function updateJointHUD(evalResult) {
  state.lastSnapshot = evalResult.angles;
  const cfg = getExerciseConfig(state.selectedExercise);
  const hasIssues = evalResult.issues.length > 0;
  const focusMetric = evalResult.repMetric === 'hold' ? 'hip' : evalResult.repMetric;

  const meters = [
    ['Shoulder', evalResult.angles.shoulder, 180, focusMetric === 'shoulder'],
    ['Elbow', evalResult.angles.elbow, 180, focusMetric === 'elbow'],
    ['Hip', evalResult.angles.hip, 180, focusMetric === 'hip'],
    ['Knee', evalResult.angles.knee, 180, focusMetric === 'knee'],
    ['Torso Tilt', evalResult.angles.torsoTilt, 90, false],
    [cfg.repMetric === 'hold' ? 'Hold Angle' : `${cfg.repMetric[0].toUpperCase()}${cfg.repMetric.slice(1)} Focus`, evalResult.primaryAngle, 180, true]
  ];
  const grid = el('jointReadout');
  grid.textContent = '';
  for (const [label, deg, maxDeg, isFocus] of meters) {
    const pct = Math.min(100, Math.max(4, Math.round((deg / maxDeg) * 100)));
    const div = document.createElement('div');
    div.className = `joint-meter${isFocus ? ' active-focus' : ''}${isFocus && hasIssues ? ' warn' : ''}`;
    div.innerHTML = `<span>${label}</span><strong>${deg}°</strong><div class="jm-track"><i style="width:${pct}%"></i></div>`;
    grid.appendChild(div);
  }

  const rawGrid = el('rawCoordsGrid');
  if (rawGrid) {
    rawGrid.textContent = '';
    for (const [label, xy] of [
      ['Shoulder', evalResult.coords.shoulder],
      ['Elbow', evalResult.coords.elbow],
      ['Hip', evalResult.coords.hip],
      ['Knee', evalResult.coords.knee],
      ['Ankle', evalResult.coords.ankle]
    ]) {
      const d = document.createElement('div');
      d.className = 'joint-item';
      d.innerHTML = `<span>${label}</span><strong>${xy}</strong>`;
      rawGrid.appendChild(d);
    }
  }

  const badge = el('formLiveBadge');
  if (evalResult.issues.length > 0) {
    badge.textContent = `FIX: ${evalResult.issues[0].split('—')[0].slice(0, 26)}`;
    badge.className = 'hud-pill hud-warn';
    evalResult.issues.forEach((m) => state.mistakes.add(m));
    renderMistakeList();
  } else {
    badge.textContent = 'GOOD FORM';
    badge.className = 'hud-pill hud-good';
  }

  if (cfg.repMetric === 'hold') {
    if (state.setStartTime) {
      el('repCount').textContent = `${Math.floor((Date.now() - state.setStartTime) / 1000)}s`;
    }
  } else {
    const primary = evalResult.primaryAngle;
    if (!cfg.invertRep) {
      if (primary <= cfg.downAngle && state.repStage === 'up') {
        state.repStage = 'down';
      } else if (primary >= cfg.upAngle && state.repStage === 'down') {
        state.repStage = 'up';
        state.repCount += 1;
        el('repCount').textContent = state.repCount;
      }
    } else {
      if (primary >= cfg.upAngle && state.repStage === 'up') {
        state.repStage = 'down';
      } else if (primary <= cfg.downAngle && state.repStage === 'down') {
        state.repStage = 'up';
        state.repCount += 1;
        el('repCount').textContent = state.repCount;
      }
    }
  }
}

function renderMistakeList() {
  const ul = el('mistakeList');
  ul.textContent = '';
  if (state.mistakes.size === 0) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No form issues flagged yet.';
    ul.appendChild(li);
    return;
  }
  for (const m of state.mistakes) {
    const li = document.createElement('li');
    li.textContent = m;
    ul.appendChild(li);
  }
}

function resetSetCounters() {
  state.repCount = 0;
  state.repStage = 'up';
  state.mistakes = new Set();
  state.setStartTime = Date.now();
  el('repCount').textContent = '0';
  el('setTimer').textContent = '0s';
  renderMistakeList();
  clearInterval(state.setTimerInterval);
  state.setTimerInterval = setInterval(() => {
    el('setTimer').textContent = `${Math.floor((Date.now() - state.setStartTime) / 1000)}s`;
  }, 500);
}

function stopCameraOrSim(keepOverlayHidden = false) {
  state.poseStartToken += 1;
  state.poseRunning = false;
  state.simRunning = false;
  cancelAnimationFrame(state.rafId);
  clearInterval(state.setTimerInterval);
  if (state.poseStream) {
    state.poseStream.getTracks().forEach((t) => t.stop());
    state.poseStream = null;
  }
  el('poseVideo').srcObject = null;
  el('startCamBtn').classList.remove('hidden');
  el('stopCamBtn').classList.add('hidden');
  if (!keepOverlayHidden && state.stageMode === 'camera') {
    el('poseOverlayHint').classList.remove('hidden');
  }
}

el('startCamBtn').addEventListener('click', async () => {
  setStageMode('camera');
  stopCameraOrSim();
  const myToken = state.poseStartToken;
  el('camStatus').textContent = 'Requesting camera & loading MediaPipe Pose tracker…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
    if (myToken !== state.poseStartToken) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    state.poseStream = stream;
    const video = el('poseVideo');
    video.srcObject = stream;
    await video.play();
    if (myToken !== state.poseStartToken) return;
    el('poseOverlayHint').classList.add('hidden');
    el('startCamBtn').classList.add('hidden');
    el('stopCamBtn').classList.remove('hidden');

    if (!state.poseLandmarker) {
      state.poseLandmarker = await loadMediaPipePose();
    }
    if (myToken !== state.poseStartToken) return;

    state.poseRunning = true;
    resetSetCounters();
    el('camStatus').textContent = 'Live joint tracking active — perform your reps in frame!';

    const canvas = el('poseCanvas');
    const ctx = canvas.getContext('2d');
    const loop = () => {
      if (!state.poseRunning) return;
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      if (canvas.width !== vw) canvas.width = vw;
      if (canvas.height !== vh) canvas.height = vh;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (video.readyState >= 2) {
        try {
          const results = state.poseLandmarker.detectForVideo(video, performance.now());
          if (results.landmarks && results.landmarks[0]) {
            const lm = results.landmarks[0].map((p) => ({ ...p, x: 1 - p.x })); // mirror to match video
            const evalRes = evaluateLandmarks(lm, state.selectedExercise);
            const angleBadge = `${evalRes.repMetric.toUpperCase()} ${evalRes.primaryAngle}°`;
            drawSkeleton(ctx, lm, canvas.width, canvas.height, evalRes.issues.length ? '#ff5c35' : '#c8ff3e', angleBadge, evalRes.repMetric);
            updateJointHUD(evalRes);
          }
        } catch {
          // skip transient frame decode error
        }
      }
      state.rafId = requestAnimationFrame(loop);
    };
    loop();
  } catch (err) {
    stopCameraOrSim();
    el('camStatus').textContent = `Camera/Pose unavailable (${err.message}). Click "Simulate Demo Set" to test the joint tracker!`;
  }
});

el('stopCamBtn').addEventListener('click', () => {
  stopCameraOrSim();
  el('camStatus').textContent = 'Camera stopped. Click Finish Set & Analyze to review your form.';
});

el('simSetBtn').addEventListener('click', () => {
  setStageMode('camera');
  stopCameraOrSim();
  el('poseOverlayHint').classList.add('hidden');
  el('startCamBtn').classList.add('hidden');
  el('stopCamBtn').classList.remove('hidden');
  state.simRunning = true;
  resetSetCounters();
  el('camStatus').textContent = 'Simulating live joint coordinates — click Finish Set & Analyze anytime!';

  const canvas = el('poseCanvas');
  const ctx = canvas.getContext('2d');
  const t0 = performance.now();
  const simLoop = (now) => {
    if (!state.simRunning) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // 3D studio stage gradient + perspective floor grid
    const bgGrad = ctx.createRadialGradient(canvas.width / 2, canvas.height * 0.35, 30, canvas.width / 2, canvas.height * 0.5, canvas.width * 0.72);
    bgGrad.addColorStop(0, '#182436');
    bgGrad.addColorStop(1, '#070a10');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(200,255,62,0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
    for (let y = 0; y < canvas.height * 0.82; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
    const horizon = canvas.height * 0.8;
    ctx.strokeStyle = 'rgba(56,189,248,0.16)';
    for (let i = -4; i <= 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2 + i * 56, horizon);
      ctx.lineTo(canvas.width / 2 + i * 160, canvas.height);
      ctx.stroke();
    }
    for (let r = 0; r < 4; r += 1) {
      const fy = horizon + r * 26;
      ctx.beginPath();
      ctx.moveTo(0, fy);
      ctx.lineTo(canvas.width, fy);
      ctx.stroke();
    }

    const lm = buildSimulatedFrame((now - t0) / 1000, state.selectedExercise);
    const evalRes = evaluateLandmarks(lm, state.selectedExercise);
    const angleBadge = `${evalRes.repMetric.toUpperCase()} ${evalRes.primaryAngle}°`;
    drawSkeleton(ctx, lm, canvas.width, canvas.height, evalRes.issues.length ? '#ff5c35' : '#c8ff3e', angleBadge, evalRes.repMetric);
    updateJointHUD(evalRes);
    state.rafId = requestAnimationFrame(simLoop);
  };
  state.rafId = requestAnimationFrame(simLoop);
});

el('finishSetBtn').addEventListener('click', async () => {
  if (!state.setStartTime) {
    el('camStatus').textContent = 'Start the camera or click Simulate Demo Set first to track a set.';
    return;
  }
  const durationSec = Math.max(1, Math.floor((Date.now() - state.setStartTime) / 1000));
  const cfg = getExerciseConfig(state.selectedExercise);
  const trackedReps = cfg.repMetric === 'hold' ? durationSec : Math.max(state.repCount, 1);
  state.setStartTime = 0;
  stopCameraOrSim();
  el('camStatus').textContent = 'Reviewing your form and joint alignment…';
  el('finishSetBtn').disabled = true;
  try {
    const res = await fetch('/api/form-analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        exercise: state.selectedExercise,
        workoutMode: state.formMode,
        reps: trackedReps,
        durationSec,
        mistakes: Array.from(state.mistakes),
        jointSnapshot: state.lastSnapshot,
        languageCode: state.currentLanguage
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Analysis failed');

    state.lastFormAnalysis = data.result.analysis;
    el('formAnalysisCard').classList.remove('hidden');
    el('formAnalysisText').textContent = state.lastFormAnalysis;
    const ib = el('formInjuryBox');
    ib.classList.remove('hidden', 'safe');
    ib.textContent = data.result.injuryWarning;
    if (state.mistakes.size === 0) ib.classList.add('safe');

    renderReadiness(data.result.readiness);
    state.cameraSets += 1;
    writeJSON(KEYS.setsCount, state.cameraSets);
    el('kpiSets').textContent = state.cameraSets;

    const repsDone = trackedReps;
    const prs = readJSON(KEYS.prs, {});
    const prev = prs[state.selectedExercise] || { bestReps: 0, sets: 0 };
    prs[state.selectedExercise] = {
      bestReps: Math.max(prev.bestReps, repsDone),
      sets: prev.sets + 1
    };
    writeJSON(KEYS.prs, prs);

    renderAnalytics();
    renderProfileDashboard();
    el('camStatus').textContent = 'Set analyzed! Read or listen to your Hinglish feedback below.';
  } catch (err) {
    el('camStatus').textContent = `Error: ${err.message}`;
  } finally {
    el('finishSetBtn').disabled = false;
  }
});

el('formSpeakBtn').addEventListener('click', () => {
  if (state.lastFormAnalysis) speakText(state.lastFormAnalysis, el('formAudio'));
});

// ========== AMIT BHAI (STRICT HINGLISH COACH) ==========
const AIT_MINI_SVG = `
  <svg class="ait-mini-avatar" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="60" cy="60" r="56" fill="#1E1F22" />
    <rect x="28" y="26" width="64" height="72" rx="30" fill="#E8AE84" />
    <path d="M28 50C28 31 41 21 60 21C79 21 92 31 92 50V44H28V50Z" fill="#141414" />
    <rect x="25" y="38" width="70" height="12" rx="6" fill="#E11D2E" />
    <path d="M38 59L54 63" stroke="#141414" stroke-width="5" stroke-linecap="round" />
    <path d="M82 59L66 63" stroke="#141414" stroke-width="5" stroke-linecap="round" />
    <circle cx="46" cy="69" r="4.5" fill="#141414" />
    <circle cx="74" cy="69" r="4.5" fill="#141414" />
    <path d="M31 75C31 90 42 100 60 100C78 100 89 90 89 75L84 74C82 84 73 91 60 91C47 91 38 84 36 74L31 75Z" fill="#141414" />
    <rect x="51" y="85" width="18" height="4.5" rx="2.25" fill="#EFEFED" />
  </svg>`;

function setAitSpeaking(isSpeaking) {
  const avatar = el('aitBhaiAvatar');
  const pill = el('aitStatusPill');
  const wave = el('aitWave');
  if (avatar) avatar.classList.toggle('speaking', isSpeaking);
  if (wave) wave.classList.toggle('speaking', isSpeaking);
  if (pill) {
    pill.classList.toggle('speaking', isSpeaking);
    pill.textContent = isSpeaking ? 'SPEAKING…' : `${(state.coachMood || 'strict').toUpperCase()} COACH · ONLINE`;
  }
}

state.coachMood = 'strict';
document.querySelectorAll('[data-coach-mood]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.coachMood = btn.dataset.coachMood;
    document.querySelectorAll('[data-coach-mood]').forEach((b) => b.classList.toggle('active', b === btn));
    setAitSpeaking(false);
  });
});

if (el('buddyAudio')) {
  el('buddyAudio').addEventListener('play', () => setAitSpeaking(true));
  el('buddyAudio').addEventListener('pause', () => setAitSpeaking(false));
  el('buddyAudio').addEventListener('ended', () => setAitSpeaking(false));
}

function appendBuddyBubble(role, text) {
  const feed = el('buddyMessages');
  const div = document.createElement('div');
  div.className = `bubble ${role === 'user' ? 'bubble-user' : 'bubble-buddy'}`;
  if (role === 'buddy') {
    const head = document.createElement('div');
    head.className = 'buddy-bubble-head';
    head.innerHTML = AIT_MINI_SVG;
    const label = document.createElement('strong');
    label.textContent = 'Amit Bhai';
    head.appendChild(label);
    div.appendChild(head);
  } else {
    const label = document.createElement('strong');
    label.textContent = state.profile?.name || 'You';
    div.appendChild(label);
  }
  const p = document.createElement('p');
  p.textContent = text;
  div.appendChild(p);
  if (role === 'buddy') {
    const speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'btn btn-secondary btn-sm';
    speakBtn.style.marginTop = '0.45rem';
    speakBtn.textContent = 'Listen';
    speakBtn.addEventListener('click', () => speakText(text, el('buddyAudio')));
    div.appendChild(speakBtn);
  }
  feed.appendChild(div);
  feed.scrollTop = feed.scrollHeight;
}

async function sendBuddyMessage(message) {
  if (!message) return;
  appendBuddyBubble('user', message);
  el('buddyInput').value = '';
  el('buddySendBtn').disabled = true;
  el('buddyTyping')?.classList.remove('hidden');
  try {
    const res = await fetch('/api/buddy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        mood: state.coachMood || 'strict',
        languageCode: state.currentLanguage,
        profile: state.profile || {},
        exerciseContext: state.selectedExercise,
        history: state.buddyHistory
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Coach unavailable right now.');
    if (data.buddy?.reply) {
      appendBuddyBubble('buddy', data.buddy.reply);
      state.buddyHistory.push({ role: 'user', content: message }, { role: 'assistant', content: data.buddy.reply });
      state.buddyHistory = state.buddyHistory.slice(-8);
      if (el('buddyAutoSpeak')?.checked) {
        speakText(data.buddy.reply, el('buddyAudio'));
      }
    }
  } catch (err) {
    appendBuddyBubble('buddy', `Network issue (${err.message}). Ek second ruk aur dobara try kar!`);
  } finally {
    el('buddyTyping')?.classList.add('hidden');
    el('buddySendBtn').disabled = false;
  }
}

el('buddyForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = el('buddyInput').value.trim();
  if (!msg) {
    el('buddyInput').placeholder = 'Type a question for Amit Bhai first…';
    return;
  }
  sendBuddyMessage(msg);
});

document.querySelectorAll('.buddy-chip').forEach((c) => {
  c.addEventListener('click', () => sendBuddyMessage(c.dataset.msg));
});

attachMic(
  el('buddyMicBtn'),
  (transcript) => sendBuddyMessage(transcript),
  (msg) => { el('buddyInput').placeholder = msg; },
  '/api/transcribe'
);

// ========== MUSIC & SPOTIFY ==========
function loadSpotifyPlaylist(playlistId, label) {
  el('spotifyEmbed').src = `https://open.spotify.com/embed/playlist/${encodeURIComponent(playlistId)}?utm_source=generator&theme=0`;
  el('nowPlayingTitle').textContent = `Now Playing: ${label}`;
}

function parseSpotifyId(url) {
  const m = String(url || '').match(/playlist[/:]([a-zA-Z0-9]+)/);
  return m ? m[1] : null;
}

function renderSavedPlaylists() {
  const list = readJSON(KEYS.playlists, []);
  const wrap = el('savedPlaylists');
  wrap.textContent = '';
  for (const pl of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'quick-pill';
    b.textContent = pl.label;
    b.addEventListener('click', () => loadSpotifyPlaylist(pl.id, pl.label));
    wrap.appendChild(b);
  }
}

document.querySelectorAll('.mood-card').forEach((card) => {
  card.addEventListener('click', (e) => {
    if (e.target.closest('.fc-flip-btn')) {
      card.classList.toggle('flipped');
      return;
    }
    document.querySelectorAll('.mood-card').forEach((c) => c.classList.remove('active'));
    card.classList.add('active');
    state.currentBpm = Number(card.dataset.bpm) || 130;
    loadSpotifyPlaylist(card.dataset.playlist, card.dataset.label);
    if (state.beatInterval) startBeat();
  });
});

el('spotifyForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = parseSpotifyId(el('spotifyUrlInput').value.trim());
  if (!id) {
    el('nowPlayingTitle').textContent = 'Paste a valid open.spotify.com/playlist/... link';
    return;
  }
  const saved = readJSON(KEYS.playlists, []);
  const label = `My Playlist #${saved.length + 1}`;
  saved.unshift({ id, label });
  writeJSON(KEYS.playlists, saved.slice(0, 6));
  renderSavedPlaylists();
  loadSpotifyPlaylist(id, label);
  el('spotifyUrlInput').value = '';
});

el('playlistFileInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 256 * 1024) {
    el('nowPlayingTitle').textContent = 'Tracklist file too large (max 256 KB).';
    e.target.value = '';
    return;
  }
  const text = await file.text();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 25);
  const ul = el('uploadedTrackList');
  ul.textContent = '';
  for (const line of lines) {
    const li = document.createElement('li');
    li.textContent = line;
    ul.appendChild(li);
  }
  el('uploadedTrackBox').classList.remove('hidden');
});

function startBeat() {
  clearInterval(state.beatInterval);
  if (!state.audioCtx) state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const ms = Math.round(60000 / state.currentBpm);
  state.beatInterval = setInterval(() => {
    const osc = state.audioCtx.createOscillator();
    const gain = state.audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, state.audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(42, state.audioCtx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.28, state.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, state.audioCtx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(state.audioCtx.destination);
    osc.start();
    osc.stop(state.audioCtx.currentTime + 0.19);
  }, ms);
  el('beatToggleBtn').textContent = `Stop Beat (${state.currentBpm} BPM)`;
}

el('beatToggleBtn').addEventListener('click', () => {
  if (state.beatInterval) {
    clearInterval(state.beatInterval);
    state.beatInterval = null;
    el('beatToggleBtn').textContent = 'Play Built-in Beat';
  } else {
    startBeat();
  }
});

// ========== FITNESS ANALYTICS CHARTS ==========
let currentAnalyticsRange = 'week';
const RING_CIRC = 2 * Math.PI * 32; // 201.06

function setRing(arcId, pctId, ratio) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const arc = el(arcId);
  const txt = el(pctId);
  if (arc) arc.style.strokeDashoffset = `${(RING_CIRC * (1 - clamped)).toFixed(2)}`;
  if (txt) txt.textContent = `${Math.round(clamped * 100)}%`;
}

function buildSmoothPath(pts) {
  if (pts.length === 0) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

function getWeightSeries() {
  const saved = readJSON(KEYS.weights, []);
  return Array.isArray(saved) ? saved.filter((d) => Number.isFinite(Number(d?.kg)) && Number(d.kg) > 0).slice(-8) : [];
}

function escapeSvgText(val) {
  return String(val ?? '').replace(/[^\w\-/:. ]/g, '');
}

function renderAnalytics(range = currentAnalyticsRange) {
  currentAnalyticsRange = range;
  if (!el('analyticsRings')) return;

  const p = state.profile || { weightKg: 70, heightCm: 174, goal: 'muscle_gain' };
  const weight = Number(p.weightKg) || 70;
  const runs = readJSON(KEYS.runs, []);
  const logs = state.logs || [];
  const goalKmDaily = getDailyRunGoalKm(p);
  const waterGoalL = Number((weight * 0.04).toFixed(1));
  const waterData = readJSON(KEYS.water, { date: getTodayKey(), liters: 0 });
  const todayWaterL = waterData.date === getTodayKey() ? Number(waterData.liters) : 0;

  const mult = range === 'day' ? 1 : range === 'month' ? 30 : 7;
  const targetKm = Number((goalKmDaily * mult).toFixed(1));
  const cutoffDate = new Date();
  cutoffDate.setHours(0, 0, 0, 0);
  if (range === 'week') cutoffDate.setDate(cutoffDate.getDate() - 6);
  else if (range === 'month') cutoffDate.setDate(cutoffDate.getDate() - 29);
  const cutoffKey = `${cutoffDate.getFullYear()}-${String(cutoffDate.getMonth() + 1).padStart(2, '0')}-${String(cutoffDate.getDate()).padStart(2, '0')}`;

  const rangeRuns = runs.filter((r) => !r.date || r.date >= cutoffKey);
  const rangeLogs = logs.filter((l) => !l.date || l.date >= cutoffKey);
  const rangeRunKm = rangeRuns.reduce((sum, r) => sum + Number(r.km || 0), 0);

  // 1. Update 3 circular progress rings (strictly real range-filtered data)
  const cardioHeading = el('ringCardioVal')?.previousElementSibling;
  if (cardioHeading) {
    cardioHeading.textContent = range === 'day' ? "TODAY'S CARDIO" : range === 'month' ? 'MONTHLY CARDIO' : 'WEEKLY CARDIO';
  }
  el('ringCardioVal').textContent = `${rangeRunKm.toFixed(1)} / ${targetKm} km`;
  el('ringCardioSub').textContent = rangeRunKm > 0 ? `${rangeRuns.length} tracked run(s)` : 'Log a run to track';
  setRing('ringCardioArc', 'ringCardioPct', rangeRunKm / Math.max(0.1, targetKm));

  const workoutGoal = range === 'day' ? 2 : range === 'month' ? 24 : 8;
  const workoutDone = rangeLogs.length + state.cameraSets;
  el('ringWorkoutVal').textContent = `${workoutDone} / ${workoutGoal}`;
  el('ringWorkoutSub').textContent = `${rangeLogs.length} logs · ${state.cameraSets} cam sets`;
  setRing('ringWorkoutArc', 'ringWorkoutPct', workoutDone / Math.max(1, workoutGoal));

  el('ringWaterVal').textContent = `${todayWaterL.toFixed(2)} / ${waterGoalL} L`;
  el('ringWaterSub').textContent = todayWaterL >= waterGoalL ? 'Goal hit today!' : `${Math.max(0, waterGoalL - todayWaterL).toFixed(2)} L left`;
  setRing('ringWaterArc', 'ringWaterPct', todayWaterL / Math.max(0.1, waterGoalL));

  // 2. Dual Smooth Area Chart (strictly real Activity & Cardio burn)
  const dayNames = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const todayDt = new Date();
  const labels = [];
  const realAct = [];
  const realCar = [];
  for (let i = 6; i >= 0; i -= 1) {
    const dt = new Date(todayDt);
    dt.setDate(todayDt.getDate() - i);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const dayLogs = logs.filter((l) => l.date === key).length;
    const dayKm = runs.filter((r) => r.date === key).reduce((s, r) => s + Number(r.km || 0), 0);
    const cardioKcal = Math.round(dayKm * weight * 1.03);
    const actKcal = cardioKcal + dayLogs * 120 + (i === 0 ? state.cameraSets * 45 : 0);
    labels.push(dayNames[dt.getDay()]);
    realCar.push(cardioKcal);
    realAct.push(actKcal);
  }

  const totalBurn = realAct.reduce((a, b) => a + b, 0);
  const avgBurn = Math.round(totalBurn / 7);
  el('trendStat').textContent = totalBurn > 0 ? `${avgBurn} kcal/day avg` : '0 kcal · Log activity';

  const W = 420, H = 170, padL = 16, padR = 16, padT = 16, padB = 28;
  const maxY = Math.max(...realAct, ...realCar, 100) * 1.16;
  const stepX = (W - padL - padR) / Math.max(1, labels.length - 1);
  const actPts = realAct.map((v, i) => ({ x: padL + i * stepX, y: H - padB - (v / maxY) * (H - padT - padB) }));
  const carPts = realCar.map((v, i) => ({ x: padL + i * stepX, y: H - padB - (v / maxY) * (H - padT - padB) }));
  const actLine = buildSmoothPath(actPts);
  const carLine = buildSmoothPath(carPts);
  const actArea = `${actLine} L ${actPts[actPts.length - 1].x} ${H - padB} L ${actPts[0].x} ${H - padB} Z`;
  const carArea = `${carLine} L ${carPts[carPts.length - 1].x} ${H - padB} L ${carPts[0].x} ${H - padB} Z`;

  el('trendAreaSvg').innerHTML = `
    <defs>
      <linearGradient id="gEmber" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#e11d2e" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="#e11d2e" stop-opacity="0.02"/>
      </linearGradient>
      <linearGradient id="gTeal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#22c55e" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#22c55e" stop-opacity="0.02"/>
      </linearGradient>
    </defs>
    ${[0.25, 0.5, 0.75, 1].map((g) => `<line x1="${padL}" y1="${padT + g * (H - padT - padB)}" x2="${W - padR}" y2="${padT + g * (H - padT - padB)}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="3,4"/>`).join('')}
    <path d="${actArea}" fill="url(#gEmber)"/>
    <path d="${carArea}" fill="url(#gTeal)"/>
    <path d="${actLine}" fill="none" stroke="#e11d2e" stroke-width="2.8" stroke-linecap="round"/>
    <path d="${carLine}" fill="none" stroke="#22c55e" stroke-width="2.4" stroke-linecap="round"/>
    ${actPts.map((pt, i) => `<circle cx="${pt.x}" cy="${pt.y}" r="${i === actPts.length - 1 ? 5 : 3}" fill="#09090b" stroke="#ff4d5a" stroke-width="2.2"/>`).join('')}
    ${labels.map((lbl, i) => `<text x="${padL + i * stepX}" y="${H - 8}" text-anchor="middle" fill="#a1a1aa" font-size="11" font-weight="600">${lbl}</text>`).join('')}
  `;

  // 3. Rounded Pill Bar Chart (real 7-day Distance from saved runs)
  const dayKms = [];
  const dayLabelsReal = [];
  for (let i = 6; i >= 0; i -= 1) {
    const dt = new Date(todayDt);
    dt.setDate(todayDt.getDate() - i);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const kmSum = runs.filter((r) => r.date === key).reduce((s, r) => s + Number(r.km || 0), 0);
    dayKms.push(Number(kmSum.toFixed(1)));
    dayLabelsReal.push(dayNames[dt.getDay()]);
  }
  const barSum = dayKms.reduce((a, b) => a + b, 0);
  el('barsStat').textContent = `${barSum.toFixed(1)} km`;
  el('barsAvgChip').textContent = barSum > 0 ? `Avg ${(barSum / 7).toFixed(1)} km/day` : 'Log a run to track';
  const maxKm = Math.max(...dayKms, goalKmDaily, 2) * 1.18;
  const goalY = H - padB - (goalKmDaily / maxKm) * (H - padT - padB);
  const slotW = (W - 36) / 7;
  el('distanceBarsSvg').innerHTML = `
    <line x1="18" y1="${goalY.toFixed(1)}" x2="${W - 18}" y2="${goalY.toFixed(1)}" stroke="#ff4d5a" stroke-width="1.5" stroke-dasharray="4,4" opacity="0.8"/>
    <text x="18" y="${Math.max(12, goalY - 6).toFixed(1)}" text-anchor="start" fill="#ff4d5a" font-size="10" font-weight="700">Goal ${goalKmDaily.toFixed(1)}km</text>
    ${dayKms.map((v, i) => {
      const h = Math.max(4, (v / maxKm) * (H - padT - padB));
      const x = 18 + i * slotW + slotW * 0.25;
      const y = H - padB - h;
      const bw = slotW * 0.5;
      const fill = v >= goalKmDaily ? '#22c55e' : v > 0 ? '#52525b' : '#26262f';
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="10" fill="${i === 6 && v > 0 ? '#e11d2e' : fill}"/>
        <text x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="#f4f4f5" font-size="9.5" font-weight="700">${v.toFixed(1)}</text>
        <text x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#a1a1aa" font-size="11" font-weight="700">${dayLabelsReal[i]}</text>`;
    }).join('')}
  `;

  // 4. Activity Split Donut (strictly real counts — zero fake floor!)
  const strengthN = logs.filter((l) => !/dal|roti|paneer|idli|poha|egg|lunch|dinner|breakfast/i.test(l.text || '')).length + state.cameraSets;
  const cardioN = runs.length;
  const dietN = logs.filter((l) => /dal|roti|paneer|idli|poha|egg|lunch|dinner|breakfast/i.test(l.text || '')).length;
  const totalN = strengthN + cardioN + dietN;
  el('donutTotalStat').textContent = `${totalN} logged`;

  const r = 48, c = 2 * Math.PI * r;
  const segs = [
    { label: 'Strength & Form', val: strengthN, color: '#e11d2e' },
    { label: 'Cardio / Runs', val: cardioN, color: '#22c55e' },
    { label: 'Desi Nutrition', val: dietN, color: '#e4e4e7' }
  ];
  let offset = 0;
  el('activityDonutSvg').innerHTML = `
    <circle cx="70" cy="70" r="${r}" fill="none" stroke="#26262f" stroke-width="18"/>
    ${totalN > 0 ? segs.filter((s) => s.val > 0).map((s) => {
      const len = (s.val / totalN) * c;
      const out = `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${s.color}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 70 70)"/>`;
      offset += len;
      return out;
    }).join('') : ''}
    <text x="70" y="68" text-anchor="middle" fill="#fafafa" font-size="19" font-weight="800">${totalN}</text>
    <text x="70" y="84" text-anchor="middle" fill="#a1a1aa" font-size="10" font-weight="700">${totalN > 0 ? 'MIX' : 'LOGGED'}</text>
  `;
  el('donutLegend').innerHTML = segs.map((s) => `
    <div class="legend-row">
      <span><i class="dot" style="background:${s.color}"></i>${s.label}</span>
      <strong>${totalN > 0 ? Math.round((s.val / totalN) * 100) : 0}%</strong>
    </div>
  `).join('');

  // 5. Weight Trend Line Chart (strictly real logged weights)
  const wSeries = getWeightSeries();
  const wH = 132;
  if (wSeries.length === 0) {
    el('weightStat').textContent = state.profile?.weightKg ? `${state.profile.weightKg} kg` : '—';
    el('weightDeltaChip').textContent = 'Log weight to track';
    el('weightLineSvg').innerHTML = `<line x1="22" y1="${wH / 2}" x2="${W - 22}" y2="${wH / 2}" stroke="rgba(255,255,255,0.12)" stroke-dasharray="4,4"/><text x="${W / 2}" y="${wH / 2 - 8}" text-anchor="middle" fill="#a1a1aa" font-size="11" font-weight="600">No weigh-ins logged yet</text>`;
  } else {
    const latest = wSeries[wSeries.length - 1].kg;
    el('weightStat').textContent = `${latest} kg`;
    if (wSeries.length === 1) {
      el('weightDeltaChip').textContent = 'Log 1 more for trend';
      el('weightLineSvg').innerHTML = `<circle cx="${W / 2}" cy="${wH / 2}" r="5" fill="#e11d2e" stroke="#09090b" stroke-width="2"/><text x="${W / 2}" y="${wH - 12}" text-anchor="middle" fill="#a1a1aa" font-size="10" font-weight="600">${escapeSvgText(wSeries[0].date)}</text>`;
    } else {
      const delta = (latest - wSeries[0].kg).toFixed(1);
      el('weightDeltaChip').textContent = `${Number(delta) > 0 ? '+' : ''}${delta} kg trend`;
      const wMin = Math.min(...wSeries.map((d) => d.kg)) - 0.8;
      const wMax = Math.max(...wSeries.map((d) => d.kg)) + 0.8;
      const wStep = (W - 44) / Math.max(1, wSeries.length - 1);
      const wPts = wSeries.map((d, i) => ({ x: 22 + i * wStep, y: wH - 26 - ((d.kg - wMin) / Math.max(0.5, wMax - wMin)) * (wH - 46) }));
      const wLine = buildSmoothPath(wPts);
      el('weightLineSvg').innerHTML = `
        <path d="${wLine}" fill="none" stroke="#fafafa" stroke-width="2.6" stroke-linecap="round"/>
        ${wPts.map((pt, i) => `<circle cx="${pt.x}" cy="${pt.y}" r="${i === wPts.length - 1 ? 5 : 3}" fill="#e11d2e" stroke="#09090b" stroke-width="2"/>
          <text x="${pt.x}" y="${wH - 8}" text-anchor="middle" fill="#a1a1aa" font-size="10" font-weight="600">${escapeSvgText(wSeries[i].date)}</text>`).join('')}
      `;
    }
  }
}

document.querySelectorAll('[data-range]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-range]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderAnalytics(btn.dataset.range);
  });
});

el('quickWeightForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const kg = Number(el('quickWeightInput').value);
  if (!Number.isFinite(kg) || kg < 25 || kg > 250) {
    el('weightDeltaChip').textContent = 'Enter 25–250 kg';
    return;
  }
  const list = readJSON(KEYS.weights, []);
  list.push({ date: new Date().toISOString().slice(5, 10), kg: Number(kg.toFixed(1)) });
  writeJSON(KEYS.weights, list.slice(-12));
  if (state.profile) {
    state.profile.weightKg = kg;
    writeJSON(KEYS.profile, state.profile);
    updateProfileUI();
  }
  el('quickWeightInput').value = '';
  updateHealthAndCardioUI();
});

// ========== HEALTH STATUS & CARDIO RUNNING TRACKER ==========
function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatPaceMMSS(decimalMin) {
  const n = Number(decimalMin);
  if (!Number.isFinite(n) || n <= 0) return '—';
  const totalSec = Math.round(n * 60);
  const mins = Math.floor(totalSec / 60);
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function getDailyRunGoalKm(profile) {
  const goal = profile?.goal || 'muscle_gain';
  const bmi = Number(calcBmi(profile?.weightKg, profile?.heightCm)) || 22.5;
  if (goal === 'fat_loss' || bmi >= 26) return 4.5;
  if (goal === 'stay_fit') return 3.5;
  if (goal === 'strength') return 2.0;
  return 2.5; // muscle_gain
}

function updateHealthAndCardioUI() {
  const hasProfile = Boolean(state.profile && state.profile.weightKg && state.profile.heightCm);
  const p = state.profile || { age: 22, weightKg: 70, heightCm: 174, goal: 'muscle_gain', dob: '2004-01-15' };
  const age = calcAge(p.dob) || p.age || 22;
  const weight = Number(p.weightKg) || 70;
  const heightCm = Number(p.heightCm) || 174;
  const heightM = heightCm / 100;
  const bmiVal = Number((weight / (heightM * heightM)).toFixed(1));
  const bmiCat = bmiVal < 18.5 ? 'Underweight' : bmiVal < 25 ? 'Normal' : bmiVal < 30 ? 'Overweight' : 'Obese';
  const minHealthyKg = (18.5 * heightM * heightM).toFixed(0);
  const maxHealthyKg = (24.9 * heightM * heightM).toFixed(0);
  const maxHr = Math.max(150, 220 - age);
  const hrLow = Math.round(maxHr * 0.6);
  const hrHigh = Math.round(maxHr * 0.8);
  const bmr = Math.round(10 * weight + 6.25 * heightCm - 5 * age + 5);
  const waterGoalL = Number((weight * 0.04).toFixed(1));
  const todayWater = readJSON(KEYS.water, { date: getTodayKey(), liters: 0 });
  const currentL = todayWater.date === getTodayKey() ? Number(todayWater.liters) : 0;

  if (el('healthStatusBadge')) {
    el('healthStatusBadge').textContent = hasProfile ? `${bmiCat} BMI` : 'Profile Pending';
    el('hlBmi').textContent = hasProfile ? `${bmiVal} (${bmiCat})` : '—';
    el('hlWeightRange').textContent = hasProfile ? `Healthy: ${minHealthyKg}–${maxHealthyKg} kg` : 'Save body stats in Profile';
    el('hlMaxHr').textContent = hasProfile ? `${maxHr} bpm max` : '— bpm';
    el('hlHrZone').textContent = hasProfile ? `Cardio zone: ${hrLow}–${hrHigh} bpm` : 'Set DOB in Profile';
    el('hlBmr').textContent = hasProfile ? `${bmr} kcal BMR` : '— kcal';
    el('hlSteps').textContent = p.goal === 'fat_loss' ? 'Steps: 10,000+/day' : 'Steps: 8,000+/day';
    el('hlWater').textContent = `${currentL.toFixed(2)} / ${waterGoalL} L`;
  }

  // Cardio Daily Target & Progress
  const goalKm = getDailyRunGoalKm(p);
  const runs = readJSON(KEYS.runs, []);
  const today = getTodayKey();
  const todayRuns = runs.filter((r) => r.date === today);
  const todayKm = todayRuns.reduce((sum, r) => sum + Number(r.km || 0), 0);
  const todayCals = Math.round(todayKm * weight * 1.03);
  const pct = Math.min(100, Math.round((todayKm / goalKm) * 100));

  if (el('dailyRunBadge')) {
    el('dailyRunBadge').textContent = `Daily Goal: ${goalKm.toFixed(1)} km`;
    el('cardioTodayKm').textContent = `${todayKm.toFixed(2)} km`;
    el('cardioGoalSub').textContent = `of ${goalKm.toFixed(1)} km daily goal`;
    el('cardioCalories').textContent = `${todayCals} kcal`;
    el('cardioHrTarget').textContent = hasProfile ? `${hrLow}–${hrHigh} bpm` : '— bpm';
    el('cardioPctLabel').textContent = `${pct}%`;
    el('cardioProgressFill').style.width = `${pct}%`;
    el('cardioPlanNote').textContent = hasProfile
      ? (p.goal === 'fat_loss'
          ? `Fat-loss target: run/brisk-walk ${goalKm.toFixed(1)} km/day staying around ${hrLow}–${hrHigh} bpm.`
          : `For your ${(p.goal || 'fitness').replace('_', ' ')} goal (Age ${age}, BMI ${bmiVal}), aim for ${goalKm.toFixed(1)} km/day at an easy conversational pace.`)
      : 'Save your Profile stats (DOB, weight, height) for exact HR zone and daily km targets.';
    renderRuns(runs);
  }
  renderAnalytics();
}

function renderRuns(runs) {
  const ul = el('runHistoryList');
  if (!ul) return;
  el('totalRunsChip').textContent = `${runs.length} ${runs.length === 1 ? 'run' : 'runs'}`;
  ul.textContent = '';
  if (runs.length === 0) {
    const li = document.createElement('li');
    li.className = 'muted empty';
    li.textContent = 'No runs logged yet. Start your first km today!';
    ul.appendChild(li);
    return;
  }
  for (const r of runs.slice(0, 12)) {
    const li = document.createElement('li');
    li.className = 'session-item';
    const meta = document.createElement('div');
    meta.className = 'session-meta';
    const left = document.createElement('span');
    left.textContent = `${r.date || ''} · ${r.feel || 'Run'}`;
    const right = document.createElement('span');
    right.textContent = `${r.paceFormatted || formatPaceMMSS(r.pace)} min/km`;
    meta.append(left, right);
    const body = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = `${Number(r.km).toFixed(2)} km`;
    body.append(strong, document.createTextNode(` in ${r.minutes ?? r.mins ?? '—'} min`));
    li.append(meta, body);
    ul.appendChild(li);
  }
}

let runCoords = [];

function saveRunEntry(km, minutes, feel = 'GPS Run', coords = null) {
  const runs = readJSON(KEYS.runs, []);
  const pace = km > 0 ? Number((minutes / km).toFixed(2)) : 0;
  const paceFormatted = pace > 0 ? formatPaceMMSS(pace) : '—';
  runs.unshift({
    date: getTodayKey(),
    km: Number(km.toFixed(2)),
    minutes: Math.max(1, Math.round(minutes)),
    pace,
    paceFormatted,
    feel,
    coords: Array.isArray(coords) && coords.length >= 2 ? coords.slice(-120) : null
  });
  writeJSON(KEYS.runs, runs.slice(0, 30));
  updateHealthAndCardioUI();
  renderProfileDashboard();
  renderRunRoute(coords, km, `${feel} · ${km.toFixed(2)} km`, pace > 0 ? pace : null);
}

const DEMO_5K_LOOP = [
  [0.12, 0.72], [0.18, 0.56], [0.27, 0.42], [0.39, 0.28], [0.54, 0.22],
  [0.68, 0.26], [0.80, 0.36], [0.86, 0.54], [0.80, 0.72], [0.66, 0.80],
  [0.49, 0.76], [0.35, 0.64], [0.23, 0.74], [0.14, 0.73]
];

function renderRunRoute(coords, totalKm = 5.0, title = 'Sample 5K City Loop', actualPace = null) {
  const pathEl = el('runRoutePath');
  const glowEl = el('runRouteGlow');
  const startDot = el('runStartDot');
  const endDot = el('runEndDot');
  if (!pathEl) return;

  const pts = Array.isArray(coords) && coords.length >= 2 ? coords : DEMO_5K_LOOP;
  const isGeo = pts[0][0] > 1 || pts[0][0] < -1 || pts[0][1] > 1;
  let norm;
  if (isGeo) {
    const lats = pts.map((p) => p[0]);
    const lons = pts.map((p) => p[1]);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    const spanLon = Math.max(0.0001, maxLon - minLon);
    const spanLat = Math.max(0.0001, maxLat - minLat);
    norm = pts.map(([lat, lon]) => [
      56 + ((lon - minLon) / spanLon) * 528,
      204 - ((lat - minLat) / spanLat) * 168
    ]);
  } else {
    norm = pts.map(([x, y]) => [x * 640, y * 240]);
  }

  const d = norm.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  pathEl.setAttribute('d', d);
  glowEl.setAttribute('d', d);
  startDot.setAttribute('cx', norm[0][0]);
  startDot.setAttribute('cy', norm[0][1]);
  startDot.setAttribute('opacity', '1');
  const last = norm[norm.length - 1];
  endDot.setAttribute('cx', last[0]);
  endDot.setAttribute('cy', last[1]);
  endDot.setAttribute('opacity', '1');

  if (el('routeTitle')) el('routeTitle').textContent = title;
  if (el('routeDistBadge')) el('routeDistBadge').textContent = `${Number(totalKm || 5).toFixed(2)} km`;

  const elevSvg = el('runElevSvg');
  if (elevSvg) {
    const isRealGps = Array.isArray(coords) && coords.length >= 2 && isGeo;
    if (isRealGps) {
      elevSvg.innerHTML = `<line x1="0" y1="60" x2="280" y2="60" stroke="#e11d2e" stroke-width="2" stroke-dasharray="4,4" opacity="0.65"/><text x="140" y="48" text-anchor="middle" fill="#a1a1aa" font-size="10" font-weight="600">GPS altitude unavailable on browser sensor</text>`;
    } else {
      elevSvg.innerHTML = `<line x1="0" y1="60" x2="280" y2="60" stroke="#52525b" stroke-width="2" stroke-dasharray="4,4"/><text x="140" y="48" text-anchor="middle" fill="#a1a1aa" font-size="10" font-weight="600">Start a GPS run to record route</text>`;
    }
  }

  const splitsEl = el('runSplitChips');
  if (splitsEl) {
    splitsEl.textContent = '';
    const basePace = Number(actualPace) > 0 ? Number(actualPace) : null;
    if (!basePace) {
      const chip = document.createElement('span');
      chip.className = 'split-chip';
      chip.textContent = 'Log a run to view pace splits';
      splitsEl.appendChild(chip);
    } else {
      const count = Math.min(6, Math.max(1, Math.round(totalKm || 1)));
      for (let k = 1; k <= count; k += 1) {
        const chip = document.createElement('span');
        chip.className = 'split-chip';
        chip.textContent = `K${k} · ${formatPaceMMSS(basePace)}`;
        splitsEl.appendChild(chip);
      }
    }
  }
}

el('previewRouteBtn')?.addEventListener('click', () => {
  renderRunRoute(DEMO_5K_LOOP, 5.0, '5K City Park Loop (Preview)');
});

const MUSCLE_LABELS = {
  shoulders: 'Shoulders',
  chest: 'Chest',
  biceps: 'Biceps',
  forearms: 'Forearms',
  abs: 'Core',
  quads: 'Quads',
  calves: 'Calves',
  upperBack: 'Upper Back',
  lats: 'Lats',
  triceps: 'Triceps',
  glutes: 'Glutes',
  hamstrings: 'Hamstrings'
};

const TIER_COLORS = {
  gold: '#facc15',
  bronze: '#e08b3e',
  wood: '#7c4e28'
};

function buildAnatomySvg(muscleColors = {}) {
  const c = (k) => muscleColors[k] || '#18181f';
  const stroke = '#52525b';
  const baseFill = '#121218';
  return `<svg class="anatomy-svg" viewBox="0 0 320 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <!-- FRONT SILHOUETTE -->
    <g transform="translate(82,8)" stroke="${stroke}" stroke-width="1.25" stroke-linejoin="round">
      <!-- Head & Neck -->
      <ellipse cx="0" cy="14" rx="10" ry="12" fill="${baseFill}"/>
      <path d="M-5 25 L-6 33 L6 33 L5 25 Z" fill="${baseFill}"/>
      <!-- Shoulders (Front Delts) -->
      <path d="M-11 33 C-24 33 -30 42 -29 53 C-24 54 -19 49 -18 42 L-11 39 Z" fill="${c('shoulders')}"/>
      <path d="M11 33 C24 33 30 42 29 53 C24 54 19 49 18 42 L11 39 Z" fill="${c('shoulders')}"/>
      <!-- Chest (Pecs) -->
      <path d="M-18 39 L-1 38 L-1 57 C-10 58 -17 55 -19 49 Z" fill="${c('chest')}"/>
      <path d="M18 39 L1 38 L1 57 C10 58 17 55 19 49 Z" fill="${c('chest')}"/>
      <!-- Biceps -->
      <path d="M-29 53 L-34 77 L-25 79 L-21 55 Z" fill="${c('biceps')}"/>
      <path d="M29 53 L34 77 L25 79 L21 55 Z" fill="${c('biceps')}"/>
      <!-- Forearms & Hands -->
      <path d="M-34 78 L-41 106 L-33 108 L-26 80 Z" fill="${c('forearms')}"/>
      <path d="M34 78 L41 106 L33 108 L26 80 Z" fill="${c('forearms')}"/>
      <ellipse cx="-38" cy="113" rx="4.5" ry="6" fill="${baseFill}"/>
      <ellipse cx="38" cy="113" rx="4.5" ry="6" fill="${baseFill}"/>
      <!-- Core / Abs -->
      <path d="M-17 56 L17 56 L14 96 L0 104 L-14 96 Z" fill="${baseFill}"/>
      <rect x="-8" y="59" width="7" height="10" rx="2" fill="${c('abs')}"/>
      <rect x="1" y="59" width="7" height="10" rx="2" fill="${c('abs')}"/>
      <rect x="-7.5" y="71" width="6.5" height="9.5" rx="2" fill="${c('abs')}"/>
      <rect x="1" y="71" width="6.5" height="9.5" rx="2" fill="${c('abs')}"/>
      <rect x="-7" y="82.5" width="6" height="9" rx="2" fill="${c('abs')}"/>
      <rect x="1" y="82.5" width="6" height="9" rx="2" fill="${c('abs')}"/>
      <!-- Quads -->
      <path d="M-15 98 L-2 106 L-5 152 L-17 150 C-21 132 -20 112 -15 98 Z" fill="${c('quads')}"/>
      <path d="M15 98 L2 106 L5 152 L17 150 C21 132 20 112 15 98 Z" fill="${c('quads')}"/>
      <!-- Calves (Front) & Feet -->
      <path d="M-17 153 L-6 154 L-9 194 L-15 194 C-19 178 -19 164 -17 153 Z" fill="${c('calves')}"/>
      <path d="M17 153 L6 154 L9 194 L15 194 C19 178 19 164 17 153 Z" fill="${c('calves')}"/>
      <path d="M-16 195 L-8 195 L-6 203 L-19 203 Z" fill="${baseFill}"/>
      <path d="M16 195 L8 195 L6 203 L19 203 Z" fill="${baseFill}"/>
      <text x="0" y="218" text-anchor="middle" fill="#a1a1aa" stroke="none" font-size="9" font-weight="700" letter-spacing="1.4">FRONT</text>
    </g>

    <!-- BACK SILHOUETTE -->
    <g transform="translate(238,8)" stroke="${stroke}" stroke-width="1.25" stroke-linejoin="round">
      <!-- Head & Neck -->
      <ellipse cx="0" cy="14" rx="10" ry="12" fill="${baseFill}"/>
      <path d="M-5 25 L-7 33 L7 33 L5 25 Z" fill="${baseFill}"/>
      <!-- Rear Delts / Shoulders -->
      <path d="M-11 33 C-24 33 -30 42 -29 53 C-24 54 -19 49 -18 42 L-11 39 Z" fill="${c('shoulders')}"/>
      <path d="M11 33 C24 33 30 42 29 53 C24 54 19 49 18 42 L11 39 Z" fill="${c('shoulders')}"/>
      <!-- Upper Back / Traps -->
      <path d="M-12 33 L12 33 L17 48 L0 59 L-17 48 Z" fill="${c('upperBack')}"/>
      <!-- Lats -->
      <path d="M-19 49 L0 60 L-1 91 L-14 91 L-18 68 Z" fill="${c('lats')}"/>
      <path d="M19 49 L0 60 L1 91 L14 91 L18 68 Z" fill="${c('lats')}"/>
      <!-- Triceps -->
      <path d="M-29 53 L-34 77 L-25 79 L-21 55 Z" fill="${c('triceps')}"/>
      <path d="M29 53 L34 77 L25 79 L21 55 Z" fill="${c('triceps')}"/>
      <!-- Forearms & Hands -->
      <path d="M-34 78 L-41 106 L-33 108 L-26 80 Z" fill="${c('forearms')}"/>
      <path d="M34 78 L41 106 L33 108 L26 80 Z" fill="${c('forearms')}"/>
      <ellipse cx="-38" cy="113" rx="4.5" ry="6" fill="${baseFill}"/>
      <ellipse cx="38" cy="113" rx="4.5" ry="6" fill="${baseFill}"/>
      <!-- Glutes -->
      <path d="M-15 92 L-1 92 L-1 114 C-11 116 -18 111 -18 102 Z" fill="${c('glutes')}"/>
      <path d="M15 92 L1 92 L1 114 C11 116 18 111 18 102 Z" fill="${c('glutes')}"/>
      <!-- Hamstrings -->
      <path d="M-17 113 L-2 115 L-5 152 L-17 150 Z" fill="${c('hamstrings')}"/>
      <path d="M17 113 L2 115 L5 152 L17 150 Z" fill="${c('hamstrings')}"/>
      <!-- Calves (Back) & Feet -->
      <path d="M-17 153 L-6 154 L-9 194 L-15 194 C-19 178 -19 164 -17 153 Z" fill="${c('calves')}"/>
      <path d="M17 153 L6 154 L9 194 L15 194 C19 178 19 164 17 153 Z" fill="${c('calves')}"/>
      <path d="M-16 195 L-8 195 L-6 203 L-19 203 Z" fill="${baseFill}"/>
      <path d="M16 195 L8 195 L6 203 L19 203 Z" fill="${baseFill}"/>
      <text x="0" y="218" text-anchor="middle" fill="#a1a1aa" stroke="none" font-size="9" font-weight="700" letter-spacing="1.4">BACK</text>
    </g>
  </svg>`;
}

function mapTextToMuscles(txt = '') {
  const s = txt.toLowerCase();
  const out = new Set();
  if (/squat|lunge|leg press|jump squat/.test(s)) { out.add('quads'); out.add('glutes'); out.add('calves'); }
  if (/deadlift|rdl|swing|hinge/.test(s)) { out.add('hamstrings'); out.add('glutes'); out.add('lats'); }
  if (/push-?up|bench|chest|incline|burpee/.test(s)) { out.add('chest'); out.add('triceps'); out.add('shoulders'); }
  if (/bicep|curl|hammer/.test(s)) { out.add('biceps'); out.add('forearms'); }
  if (/shoulder|overhead|press|lateral raise|pike|bowler/.test(s)) { out.add('shoulders'); out.add('triceps'); }
  if (/pulldown|lat|row|pull-?up|back/.test(s)) { out.add('lats'); out.add('upperBack'); out.add('biceps'); }
  if (/plank|climber|core|abs|crunch/.test(s)) { out.add('abs'); out.add('shoulders'); }
  if (/dip|pushdown|tricep/.test(s)) { out.add('triceps'); }
  if (/bridge/.test(s)) { out.add('glutes'); out.add('hamstrings'); }
  if (/jumping jack|star jump/.test(s)) { out.add('shoulders'); out.add('calves'); }
  return Array.from(out);
}

function computeMuscleStats(prs, logs, runs) {
  const counts = {};
  Object.keys(MUSCLE_LABELS).forEach((k) => { counts[k] = 0; });

  const nowMs = Date.now();
  const dayMs = 86400000;
  const thisWeekSet = new Set();
  const lastWeekSet = new Set();

  for (const [exName, info] of Object.entries(prs || {})) {
    const ms = mapTextToMuscles(exName);
    const setsN = Math.max(1, Number(info?.sets) || 1);
    ms.forEach((m) => {
      counts[m] += setsN;
      thisWeekSet.add(m);
    });
  }

  for (const l of logs || []) {
    const ms = mapTextToMuscles(l.text || '');
    const dTime = l.date ? new Date(l.date).getTime() : nowMs;
    const diffDays = (nowMs - dTime) / dayMs;
    ms.forEach((m) => {
      counts[m] += 1;
      if (diffDays <= 7) thisWeekSet.add(m);
      else if (diffDays <= 14) lastWeekSet.add(m);
    });
  }

  for (const r of runs || []) {
    const dTime = r.date ? new Date(r.date).getTime() : nowMs;
    const diffDays = (nowMs - dTime) / dayMs;
    ['quads', 'hamstrings', 'calves'].forEach((m) => {
      counts[m] += 1;
      if (diffDays <= 7) thisWeekSet.add(m);
      else if (diffDays <= 14) lastWeekSet.add(m);
    });
  }

  const totalHits = Object.values(counts).reduce((a, b) => a + b, 0);

  const tierColors = {};
  const tierCounts = { gold: 0, bronze: 0, wood: 0 };
  Object.keys(MUSCLE_LABELS).forEach((m) => {
    const n = counts[m];
    if (n >= 3) { tierColors[m] = TIER_COLORS.gold; tierCounts.gold += 1; }
    else if (n >= 1) { tierColors[m] = TIER_COLORS.bronze; tierCounts.bronze += 1; }
    else { tierColors[m] = TIER_COLORS.wood; tierCounts.wood += 1; }
  });

  const score = totalHits;
  let rank = { name: 'Wood', cls: 'rank-wood', tier: 'Starter' };
  if (score >= 40) rank = { name: 'Crimson', cls: 'rank-crimson', tier: 'Tier 5' };
  else if (score >= 25) rank = { name: 'Gold', cls: 'rank-gold', tier: 'Tier 4' };
  else if (score >= 12) rank = { name: 'Silver', cls: 'rank-silver', tier: 'Tier 3' };
  else if (score >= 1) rank = { name: 'Bronze', cls: 'rank-bronze', tier: 'Tier 2' };

  return {
    tierColors,
    tierCounts,
    rank,
    score,
    thisWeekMuscles: Array.from(thisWeekSet),
    lastWeekMuscles: Array.from(lastWeekSet)
  };
}

document.querySelectorAll('[data-trained-week]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeTrainedWeek = btn.dataset.trainedWeek;
    document.querySelectorAll('[data-trained-week]').forEach((b) => b.classList.toggle('active', b === btn));
    renderProfileDashboard();
  });
});

function renderProfileDashboard() {
  const p = state.profile;
  const runs = readJSON(KEYS.runs, []);
  const logs = state.logs || [];
  const prs = readJSON(KEYS.prs, {});

  if (el('profBigAvatar')) el('profBigAvatar').textContent = (p?.name || 'A')[0].toUpperCase();
  if (el('profBannerName')) el('profBannerName').textContent = p?.name || 'Athlete Profile';
  if (el('profBannerMeta')) {
    const meta = p ? `${p.goal.replace('_', ' ').toUpperCase()} · ${p.workoutMode.toUpperCase()} · ${p.weightKg}kg · ${p.heightCm}cm` : 'Save your body stats below to unlock personalized PRs & targets.';
    el('profBannerMeta').textContent = meta;
  }

  const totalKm = runs.reduce((s, r) => s + Number(r.km || 0), 0);
  if (el('profTotalWorkouts')) el('profTotalWorkouts').textContent = logs.length + state.cameraSets;
  if (el('profTotalKm')) el('profTotalKm').textContent = totalKm.toFixed(1);
  if (el('profTotalSets')) el('profTotalSets').textContent = state.cameraSets;
  const uniqueDays = new Set([...logs.map((l) => l.date || getTodayKey()), ...runs.map((r) => r.date)]).size;
  if (el('profStreak')) el('profStreak').textContent = `${uniqueDays}d`;

  const longest = runs.reduce((m, r) => Math.max(m, Number(r.km || 0)), 0);
  const paces = runs.map((r) => Number(r.pace)).filter((n) => Number.isFinite(n) && n > 0);
  const bestPace = paces.length ? formatPaceMMSS(Math.min(...paces)) : '—';
  if (el('prLongestRun')) el('prLongestRun').textContent = `${longest.toFixed(2)} km`;
  if (el('prBestPace')) el('prBestPace').textContent = bestPace === '—' ? '—' : `${bestPace} /km`;

  const prEntries = Object.entries(prs);
  if (prEntries.length) {
    const byReps = [...prEntries].sort((a, b) => b[1].bestReps - a[1].bestReps)[0];
    const bySets = [...prEntries].sort((a, b) => b[1].sets - a[1].sets)[0];
    if (el('prBestReps')) el('prBestReps').textContent = `${byReps[1].bestReps}`;
    if (el('prBestRepsEx')) el('prBestRepsEx').textContent = byReps[0];
    if (el('prTopExercise')) el('prTopExercise').textContent = bySets[0];
    if (el('prTopExSub')) el('prTopExSub').textContent = `${bySets[1].sets} set${bySets[1].sets === 1 ? '' : 's'} tracked`;
  } else {
    if (el('prBestReps')) el('prBestReps').textContent = '0';
    if (el('prBestRepsEx')) el('prBestRepsEx').textContent = 'no sets yet';
    if (el('prTopExercise')) el('prTopExercise').textContent = '—';
    if (el('prTopExSub')) el('prTopExSub').textContent = 'no sets tracked yet';
  }

  // Muscle Rank & Trained Areas Heatmaps
  const mStats = computeMuscleStats(prs, logs, runs);
  if (el('profRankName')) {
    el('profRankName').textContent = mStats.rank.name;
    el('profRankName').className = `rank-title ${mStats.rank.cls}`;
  }
  if (el('profRankTierPill')) el('profRankTierPill').textContent = `${mStats.rank.tier} · ${mStats.score * 10} pts`;
  if (el('rankBodySvg')) el('rankBodySvg').innerHTML = buildAnatomySvg(mStats.tierColors);
  if (el('rankLegendRow')) {
    el('rankLegendRow').innerHTML = `
      <span class="rank-pill"><i style="background:${TIER_COLORS.gold}"></i>Gold: ${mStats.tierCounts.gold}</span>
      <span class="rank-pill"><i style="background:${TIER_COLORS.bronze}"></i>Bronze: ${mStats.tierCounts.bronze}</span>
      <span class="rank-pill"><i style="background:${TIER_COLORS.wood}"></i>Wood: ${mStats.tierCounts.wood}</span>
    `;
  }

  const isThisWeek = (state.activeTrainedWeek || 'this') === 'this';
  if (el('trainedWeekSub')) el('trainedWeekSub').textContent = isThisWeek ? 'This week' : 'Last week';
  const activeList = isThisWeek ? mStats.thisWeekMuscles : mStats.lastWeekMuscles;
  const activeColor = isThisWeek ? '#e11d2e' : '#60a5fa';
  const trainedColors = {};
  activeList.forEach((m) => { trainedColors[m] = activeColor; });
  if (el('trainedBodySvg')) el('trainedBodySvg').innerHTML = buildAnatomySvg(trainedColors);
  if (el('trainedMuscleChips')) {
    el('trainedMuscleChips').innerHTML = activeList.length
      ? activeList
          .slice(0, 5)
          .map((m) => `<span class="rank-pill"><i style="background:${activeColor}"></i>${MUSCLE_LABELS[m] || m}</span>`)
          .join('')
      : `<span class="rank-pill">${isThisWeek ? 'No activity this week yet' : 'No activity last week yet'}</span>`;
  }

  // Best Runs Ranked List
  if (el('profRunsCountChip')) el('profRunsCountChip').textContent = `${runs.length} run${runs.length === 1 ? '' : 's'}`;
  const runsListEl = el('profBestRunsList');
  if (runsListEl) {
    runsListEl.textContent = '';
    if (!runs.length) {
      const box = document.createElement('div');
      box.className = 'pr-rank-row';
      box.innerHTML = `<div class="pr-rank-left"><span class="pr-medal">—</span><div><strong>No runs recorded yet</strong><small>Track a GPS or manual run to rank your PRs.</small></div></div>`;
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'quick-pill';
      go.style.padding = '0.26rem 0.7rem';
      go.style.fontSize = '0.72rem';
      go.textContent = 'Run →';
      go.addEventListener('click', () => switchView('cardio'));
      box.appendChild(go);
      runsListEl.appendChild(box);
    } else {
      const topRuns = [...runs]
        .sort((a, b) => (Number(b.km) || 0) - (Number(a.km) || 0) || (Number(a.pace) || 99) - (Number(b.pace) || 99))
        .slice(0, 4);
      topRuns.forEach((r, idx) => {
        const row = document.createElement('div');
        row.className = 'pr-rank-row';
        const left = document.createElement('div');
        left.className = 'pr-rank-left';
        const medal = document.createElement('span');
        medal.className = `pr-medal${idx === 0 ? ' top1' : ''}`;
        medal.textContent = `#${idx + 1}`;
        const meta = document.createElement('div');
        const t = document.createElement('strong');
        t.textContent = `${Number(r.km || 0).toFixed(2)} km Run`;
        const sub = document.createElement('small');
        sub.textContent = `${r.minutes ?? r.mins ?? '—'} min · ${r.date || 'Recent'}`;
        meta.append(t, sub);
        left.append(medal, meta);

        const val = document.createElement('span');
        val.className = 'pr-rank-val';
        val.textContent = r.pace ? `${r.paceFormatted || formatPaceMMSS(r.pace)} /km` : '—';
        row.append(left, val);
        runsListEl.appendChild(row);
      });
    }
  }

  const svg = el('profActivityChart');
  if (svg) {
    const days = [];
    const today = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const dayKm = runs.filter((r) => r.date === key).reduce((s, r) => s + Number(r.km || 0), 0);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2);
      days.push({ label, val: Number(dayKm.toFixed(1)) });
    }
    const maxV = Math.max(3, ...days.map((d) => d.val));
    svg.innerHTML = days.map((d, i) => {
      const x = 22 + i * 56;
      const h = Math.max(4, Math.round((d.val / maxV) * 118));
      const y = 138 - h;
      const fill = i === 6 && d.val > 0 ? '#e11d2e' : d.val > 0 ? '#52525b' : '#26262f';
      return `<rect x="${x}" y="${y}" width="32" height="${h}" rx="10" fill="${fill}" opacity="${i === 6 ? 1 : 0.88}" />
        <text x="${x + 16}" y="${y - 6}" text-anchor="middle" fill="#f4f4f5" font-size="10" font-weight="700" font-family="JetBrains Mono">${d.val.toFixed(1)}</text>
        <text x="${x + 16}" y="158" text-anchor="middle" fill="#a1a1aa" font-size="11" font-weight="600">${d.label}</text>`;
    }).join('');
  }

  // Best Sets Done Ranked List
  const totalTrackedSets = prEntries.reduce((s, [, info]) => s + (Number(info?.sets) || 0), 0);
  if (el('profSetsCountChip')) el('profSetsCountChip').textContent = `${totalTrackedSets} set${totalTrackedSets === 1 ? '' : 's'}`;
  const exWrap = el('profBestExChart');
  if (exWrap) {
    exWrap.textContent = '';
    if (!prEntries.length) {
      const box = document.createElement('div');
      box.className = 'pr-rank-row';
      box.innerHTML = `<div class="pr-rank-left"><span class="pr-medal">—</span><div><strong>No camera sets yet</strong><small>Finish a Form Check set to rank your best reps.</small></div></div>`;
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'quick-pill';
      go.style.padding = '0.26rem 0.7rem';
      go.style.fontSize = '0.72rem';
      go.textContent = 'Form Cam →';
      go.addEventListener('click', () => switchView('formcheck'));
      box.appendChild(go);
      exWrap.appendChild(box);
    } else {
      const top5 = [...prEntries].sort((a, b) => b[1].bestReps - a[1].bestReps).slice(0, 5);
      const maxR = Math.max(1, top5[0][1].bestReps);
      top5.forEach(([name, info], idx) => {
        const row = document.createElement('div');
        row.className = 'pr-rank-row';
        row.style.flexDirection = 'column';
        row.style.alignItems = 'stretch';
        row.style.gap = '0.45rem';

        const top = document.createElement('div');
        top.style.display = 'flex';
        top.style.alignItems = 'center';
        top.style.justifyContent = 'space-between';
        top.style.gap = '0.6rem';

        const left = document.createElement('div');
        left.className = 'pr-rank-left';
        const medal = document.createElement('span');
        medal.className = `pr-medal${idx === 0 ? ' top1' : ''}`;
        medal.textContent = `#${idx + 1}`;
        const meta = document.createElement('div');
        const nm = document.createElement('strong');
        nm.textContent = name;
        const sub = document.createElement('small');
        sub.textContent = `${info.sets} set${info.sets === 1 ? '' : 's'} completed`;
        meta.append(nm, sub);
        left.append(medal, meta);

        const val = document.createElement('span');
        val.className = 'pr-rank-val';
        val.textContent = `${info.bestReps} ${info.bestReps === 1 ? 'rep' : 'reps'}`;
        top.append(left, val);

        const track = document.createElement('div');
        track.className = 'prob-track';
        track.innerHTML = `<div class="prob-fill fill-push" style="width:${Math.round((info.bestReps / maxR) * 100)}%"></div>`;
        row.append(top, track);
        exWrap.appendChild(row);
      });
    }
  }
}

el('addWaterBtn')?.addEventListener('click', () => {
  const today = getTodayKey();
  const prev = readJSON(KEYS.water, { date: today, liters: 0 });
  const liters = (prev.date === today ? Number(prev.liters) : 0) + 0.25;
  writeJSON(KEYS.water, { date: today, liters });
  updateHealthAndCardioUI();
});

el('manualRunForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const km = Number(el('manualKmInput').value);
  const mins = Number(el('manualMinInput').value);
  const feel = el('manualRunFeel').value;
  if (!Number.isFinite(km) || km <= 0 || km > 200 || !Number.isFinite(mins) || mins <= 0 || mins > 1440) {
    if (el('runGpsStatus')) el('runGpsStatus').textContent = 'Enter valid distance (0.1–200 km) & time (1–1440 min).';
    return;
  }
  saveRunEntry(km, mins, feel);
  el('manualKmInput').value = '';
  el('manualMinInput').value = '';
});

// Live GPS Run Tracker (Haversine distance + fallback simulation)
let runWatchId = null;
let runTimerId = null;
let runStartMs = 0;
let runLastPos = null;
let runDistKm = 0;

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateLiveRunReadout() {
  const elapsedSec = Math.max(0, Math.floor((Date.now() - runStartMs) / 1000));
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');
  el('liveRunKm').textContent = runDistKm.toFixed(2);
  el('liveRunTime').textContent = `${mm}:${ss}`;
  el('liveRunPace').textContent = runDistKm >= 0.05 ? formatPaceMMSS((elapsedSec / 60) / runDistKm) : '—';
}

el('startRunBtn')?.addEventListener('click', () => {
  clearInterval(runTimerId);
  runDistKm = 0;
  runCoords = [];
  runLastPos = null;
  runStartMs = Date.now();
  el('startRunBtn').classList.add('hidden');
  el('stopRunBtn').classList.remove('hidden');
  el('runGpsStatus').textContent = 'Tracking…';

  runTimerId = setInterval(() => {
    // gentle treadmill estimate only when no active GPS watcher
    if (runWatchId === null) runDistKm += 0.0024;
    updateLiveRunReadout();
  }, 1000);

  if (navigator.geolocation) {
    runWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        el('runGpsStatus').textContent = 'GPS Locked';
        if (runLastPos) {
          const d = haversineKm(runLastPos.lat, runLastPos.lon, pos.coords.latitude, pos.coords.longitude);
          if (d > 0.004 && d < 0.5) runDistKm += d;
        }
        runLastPos = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        runCoords.push([pos.coords.latitude, pos.coords.longitude]);
        renderRunRoute(runCoords, runDistKm, `Live Run · ${runDistKm.toFixed(2)} km`);
        updateLiveRunReadout();
      },
      () => {
        el('runGpsStatus').textContent = 'Indoor Timer Mode';
        runWatchId = null;
      },
      { enableHighAccuracy: true, maximumAge: 2000 }
    );
  }
});

el('stopRunBtn')?.addEventListener('click', () => {
  if (runWatchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(runWatchId);
    runWatchId = null;
  }
  clearInterval(runTimerId);
  const mins = Math.max(1, (Date.now() - runStartMs) / 60000);
  if (runDistKm >= 0.05) {
    saveRunEntry(runDistKm, mins, 'Live GPS Run', runCoords);
    el('runGpsStatus').textContent = 'Saved!';
  } else {
    el('runGpsStatus').textContent = 'Too short (<50m) — not saved';
  }
  el('startRunBtn').classList.remove('hidden');
  el('stopRunBtn').classList.add('hidden');
});

document.querySelectorAll('[data-quick-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.quickMode;
    const ex = btn.dataset.quickEx;
    if (mode) {
      state.formMode = mode;
      if (state.profile) {
        state.profile.workoutMode = mode;
        writeJSON(KEYS.profile, state.profile);
      }
    }
    if (ex) state.selectedExercise = ex;
    updateProfileUI();
    renderExercises();
    switchView('formcheck');
  });
});

function activatePanelTab(attrName, panePrefix, key) {
  document.querySelectorAll(`[${attrName}]`).forEach((b) => b.classList.toggle('active', b.getAttribute(attrName) === key));
  document.querySelectorAll(`[id^="${panePrefix}"]`).forEach((p) => p.classList.toggle('active', p.id === `${panePrefix}${key}`));
}

function wirePanelTabs(attrName, panePrefix) {
  document.querySelectorAll(`[${attrName}]`).forEach((btn) => {
    btn.addEventListener('click', () => activatePanelTab(attrName, panePrefix, btn.getAttribute(attrName)));
  });
}

wirePanelTabs('data-hub-tab', 'hubPane-');
wirePanelTabs('data-chart-tab', 'chartPane-');
wirePanelTabs('data-cardio-tab', 'cardioPane-');
wirePanelTabs('data-prof-tab', 'profPane-');

// ========== INIT ==========
async function init() {
  state.logs = readJSON(KEYS.logs, []);
  state.profile = readJSON(KEYS.profile, null);
  state.plan = readJSON(KEYS.plan, null);
  state.cameraSets = Number(readJSON(KEYS.setsCount, 0)) || 0;
  el('kpiSets').textContent = state.cameraSets;

  renderLogs();
  updateTimer();
  updateProfileUI();
  updateHealthAndCardioUI();
  renderProfileDashboard();
  const latestRun = readJSON(KEYS.runs, []).find((r) => Number(r.km) > 0);
  renderRunRoute(
    latestRun?.coords || DEMO_5K_LOOP,
    latestRun?.km || 5.0,
    latestRun?.coords?.length >= 2 ? `Latest Run · ${latestRun.km} km` : '5K City Park Loop (Preview)',
    latestRun?.pace || null
  );
  renderExercises();
  setStageMode('model3d');
  renderMealPresets();
  renderMealTracker();
  renderSavedPlaylists();
  requestAnimationFrame(positionNavSliders);
  setTimeout(positionNavSliders, 120);
  if (state.plan) renderPlan(state.plan);

  try {
    const langs = await fetch('/api/languages').then((r) => r.json());
    state.languages = langs.languages || [];
    for (const selectId of ['languageSelect', 'translateSelect', 'planTranslateSelect']) {
      const sel = el(selectId);
      sel.textContent = '';
      for (const lang of state.languages) {
        const opt = document.createElement('option');
        opt.value = lang.code;
        opt.textContent = selectId === 'languageSelect' ? `${lang.nativeName} · ${lang.name}` : lang.name;
        sel.appendChild(opt);
      }
    }
    el('languageSelect').value = 'hi-IN';
    el('translateSelect').value = 'en-IN';
    el('planTranslateSelect').value = 'hi-IN';
  } catch (err) {
    setStatus(`Startup check failed: ${err.message}`);
  }

  el('languageSelect').addEventListener('change', () => {
    state.currentLanguage = el('languageSelect').value;
  });
}

init();

window.addEventListener('beforeunload', () => {
  stopCameraOrSim(true);
  if (runWatchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(runWatchId);
  }
  clearInterval(runTimerId);
  if (activeRecorder) {
    micAborted = true;
    try { activeRecorder.stop(); } catch {}
  }
});
