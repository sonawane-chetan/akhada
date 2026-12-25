const STORAGE_KEY = 'akhada_session_logs_v1';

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
  logs: [],
  mediaRecorder: null,
  audioChunks: [],
  recording: false,
  timerPreset: 90,
  timerRemaining: 90,
  timerInterval: null
};

const el = {
  modeBadge: document.getElementById('modeBadge'),
  languageSelect: document.getElementById('languageSelect'),
  translateSelect: document.getElementById('translateSelect'),
  logForm: document.getElementById('logForm'),
  logInput: document.getElementById('logInput'),
  micBtn: document.getElementById('micBtn'),
  micLabel: document.getElementById('micLabel'),
  submitBtn: document.getElementById('submitBtn'),
  statusText: document.getElementById('statusText'),
  coachCard: document.getElementById('coachCard'),
  coachMeta: document.getElementById('coachMeta'),
  coachReply: document.getElementById('coachReply'),
  listenBtn: document.getElementById('listenBtn'),
  translateBtn: document.getElementById('translateBtn'),
  ttsAudio: document.getElementById('ttsAudio'),
  translationBox: document.getElementById('translationBox'),
  translationLabel: document.getElementById('translationLabel'),
  translationText: document.getElementById('translationText'),
  readinessRecommendation: document.getElementById('readinessRecommendation'),
  probabilityBars: document.getElementById('probabilityBars'),
  injuryAlert: document.getElementById('injuryAlert'),
  timerDisplay: document.getElementById('timerDisplay'),
  timerToggleBtn: document.getElementById('timerToggleBtn'),
  timerResetBtn: document.getElementById('timerResetBtn'),
  streakCount: document.getElementById('streakCount'),
  sessionLogList: document.getElementById('sessionLogList')
};

function setStatus(message) {
  el.statusText.textContent = message;
}

function loadLogs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.logs = raw ? JSON.parse(raw) : [];
  } catch {
    state.logs = [];
  }
  renderLogs();
}

function saveLog(entry) {
  state.logs.unshift(entry);
  state.logs = state.logs.slice(0, 15);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.logs));
  } catch {
    // ignore storage quota errors
  }
  renderLogs();
}

function renderLogs() {
  const count = state.logs.length;
  el.streakCount.textContent = `${count} ${count === 1 ? 'log' : 'logs'}`;
  el.sessionLogList.textContent = '';

  if (count === 0) {
    const li = document.createElement('li');
    li.className = 'muted empty-item';
    li.textContent = 'No logs yet today. Hit your first set!';
    el.sessionLogList.appendChild(li);
    return;
  }

  for (const item of state.logs) {
    const li = document.createElement('li');
    li.className = 'session-item';

    const meta = document.createElement('div');
    meta.className = 'session-item-meta';
    const langSpan = document.createElement('span');
    langSpan.textContent = `${item.languageCode} · ${item.recommendation || 'logged'}`;
    const timeSpan = document.createElement('span');
    timeSpan.textContent = item.time;
    meta.append(langSpan, timeSpan);

    const text = document.createElement('div');
    text.textContent = item.text.length > 90 ? `${item.text.slice(0, 90)}…` : item.text;

    li.append(meta, text);
    el.sessionLogList.appendChild(li);
  }
}

function renderReadiness(readiness) {
  if (!readiness) return;
  const label = RECOMMENDATION_LABELS[readiness.recommendation] || readiness.recommendation;
  el.readinessRecommendation.textContent = `Next Call: ${label}`;

  const probs = readiness.probabilities || {};
  for (const row of el.probabilityBars.querySelectorAll('.prob-row')) {
    const key = row.dataset.key;
    const pct = Math.round(Math.max(0, Math.min(1, Number(probs[key] ?? 0))) * 100);
    row.querySelector('.prob-val').textContent = `${pct}%`;
    row.querySelector('.prob-fill').style.width = `${pct}%`;
  }

  if (readiness.injuryRisk) {
    const riskPct = Math.round(Number(readiness.injuryRisk.yes ?? 0) * 100);
    el.injuryAlert.classList.remove('hidden', 'injury-safe');
    if (readiness.injuryRisk.flagged) {
      el.injuryAlert.textContent = `⚠️ Elevated fatigue/injury risk (${riskPct}%). Warm up carefully, reduce load if pain persists.`;
    } else {
      el.injuryAlert.classList.add('injury-safe');
      el.injuryAlert.textContent = `✅ Low injury risk (${riskPct}%). Keep reps controlled and breathe steadily.`;
    }
  }
}

function renderCoach(coach) {
  if (!coach) return;
  state.lastReply = coach.reply || '';
  el.coachCard.classList.remove('hidden');
  el.coachReply.textContent = state.lastReply;
  el.coachMeta.textContent = `${coach.product} · ${coach.mode === 'live' ? 'Live' : 'Demo'}`;
  el.translationBox.classList.add('hidden');
  el.ttsAudio.classList.add('hidden');
}

async function initApp() {
  loadLogs();
  updateTimerDisplay();

  try {
    const [healthRes, langRes] = await Promise.all([
      fetch('/api/health').then((r) => r.json()),
      fetch('/api/languages').then((r) => r.json())
    ]);

    if (healthRes.mode === 'live') {
      el.modeBadge.textContent = 'Live · Sarvam API';
      el.modeBadge.className = 'badge badge-live';
    } else {
      el.modeBadge.textContent = 'Demo Mode · Add API Key';
      el.modeBadge.className = 'badge badge-demo';
    }

    state.languages = langRes.languages || [];
    el.languageSelect.textContent = '';
    el.translateSelect.textContent = '';

    for (const lang of state.languages) {
      const opt1 = document.createElement('option');
      opt1.value = lang.code;
      opt1.textContent = `${lang.nativeName} (${lang.name})`;
      el.languageSelect.appendChild(opt1);

      const opt2 = document.createElement('option');
      opt2.value = lang.code;
      opt2.textContent = lang.name;
      el.translateSelect.appendChild(opt2);
    }

    el.languageSelect.value = 'hi-IN';
    el.translateSelect.value = 'en-IN';
  } catch (err) {
    setStatus(`Startup check failed: ${err.message}`);
  }
}

el.languageSelect.addEventListener('change', () => {
  state.currentLanguage = el.languageSelect.value;
  const lang = state.languages.find((l) => l.code === state.currentLanguage);
  if (lang?.samplePrompt && !el.logInput.value.trim()) {
    el.logInput.placeholder = lang.samplePrompt;
  }
});

for (const btn of document.querySelectorAll('[data-sample]')) {
  btn.addEventListener('click', () => {
    const key = btn.dataset.sample;
    if (SAMPLE_PROMPTS[key]) {
      el.logInput.value = SAMPLE_PROMPTS[key];
      el.logInput.focus();
    }
  });
}

el.logForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = el.logInput.value.trim();
  if (!message) return;

  el.submitBtn.disabled = true;
  setStatus('Calling Sarvam 105B + Sarvam Prism…');

  try {
    const res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        languageCode: state.currentLanguage,
        history: state.history
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Could not process workout log.');
    }

    renderCoach(data.coach);
    renderReadiness(data.readiness);

    state.history.push(
      { role: 'user', content: message },
      { role: 'assistant', content: data.coach.reply }
    );
    state.history = state.history.slice(-6);

    saveLog({
      text: message,
      languageCode: state.currentLanguage,
      recommendation: data.readiness?.recommendation || '',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    setStatus(`Logged in ${state.currentLanguage}. Ready for your next set.`);
  } catch (err) {
    setStatus(`Error: ${err.message}`);
  } finally {
    el.submitBtn.disabled = false;
  }
});

async function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

el.micBtn.addEventListener('click', async () => {
  if (state.recording && state.mediaRecorder) {
    state.mediaRecorder.stop();
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    setStatus('Microphone recording not supported in this browser. Type your log instead.');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

    state.audioChunks = [];
    state.mediaRecorder = recorder;
    state.recording = true;
    el.micBtn.classList.add('mic-recording');
    el.micBtn.setAttribute('aria-pressed', 'true');
    el.micLabel.textContent = 'Stop Recording';
    setStatus('Listening… speak your sets, reps, or meal.');

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) state.audioChunks.push(e.data);
    };

    recorder.onstop = async () => {
      state.recording = false;
      el.micBtn.classList.remove('mic-recording');
      el.micBtn.setAttribute('aria-pressed', 'false');
      el.micLabel.textContent = 'Speak Log (Saaras)';
      stream.getTracks().forEach((t) => t.stop());

      const audioBlob = new Blob(state.audioChunks, { type: recorder.mimeType || 'audio/webm' });
      setStatus('Transcribing with Saaras + generating coaching…');

      try {
        const audioBase64 = await blobToBase64(audioBlob);
        const res = await fetch('/api/voice-log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64,
            mimeType: audioBlob.type || 'audio/webm',
            languageCode: state.currentLanguage
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Voice transcription failed.');
        }

        if (data.stt?.transcript) {
          el.logInput.value = data.stt.transcript;
        }
        renderCoach(data.coach);
        renderReadiness(data.readiness);
        if (data.stt?.transcript) {
          saveLog({
            text: data.stt.transcript,
            languageCode: state.currentLanguage,
            recommendation: data.readiness?.recommendation || '',
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          });
        }
        setStatus(`Voice log processed (${data.stt?.mode === 'live' ? 'Live Saaras' : 'Demo preview'}).`);
      } catch (err) {
        setStatus(`Voice error: ${err.message}`);
      }
    };

    recorder.start();
  } catch (err) {
    setStatus(`Microphone permission denied or unavailable: ${err.message}`);
  }
});

el.listenBtn.addEventListener('click', async () => {
  if (!state.lastReply) return;
  el.listenBtn.disabled = true;
  setStatus('Generating spoken cue with Bulbul…');

  try {
    const res = await fetch('/api/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: state.lastReply,
        languageCode: state.currentLanguage
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Speech synthesis failed.');
    }

    const speech = data.speech;
    if (speech?.audioBase64) {
      el.ttsAudio.src = `data:${speech.mimeType || 'audio/wav'};base64,${speech.audioBase64}`;
      el.ttsAudio.classList.remove('hidden');
      await el.ttsAudio.play().catch(() => {});
      setStatus('Playing Bulbul voice cue.');
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(state.lastReply);
      utterance.lang = state.currentLanguage;
      window.speechSynthesis.speak(utterance);
      setStatus('Demo mode: playing browser speech preview (add API key for Bulbul).');
    } else {
      setStatus('Demo mode: add SARVAM_API_KEY in .env for Bulbul TTS audio.');
    }
  } catch (err) {
    setStatus(`TTS error: ${err.message}`);
  } finally {
    el.listenBtn.disabled = false;
  }
});

el.translateBtn.addEventListener('click', async () => {
  if (!state.lastReply) return;
  const targetLanguageCode = el.translateSelect.value;
  el.translateBtn.disabled = true;
  setStatus(`Translating coach cue to ${targetLanguageCode} with Mayura…`);

  try {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: state.lastReply,
        sourceLanguageCode: 'auto',
        targetLanguageCode
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Translation failed.');
    }

    const targetLang = state.languages.find((l) => l.code === targetLanguageCode);
    el.translationLabel.textContent = `Translated to ${targetLang ? targetLang.name : targetLanguageCode}`;
    el.translationText.textContent = data.translation.translatedText;
    el.translationBox.classList.remove('hidden');
    setStatus('Translation complete.');
  } catch (err) {
    setStatus(`Translate error: ${err.message}`);
  } finally {
    el.translateBtn.disabled = false;
  }
});

function updateTimerDisplay() {
  const mins = String(Math.floor(state.timerRemaining / 60)).padStart(2, '0');
  const secs = String(state.timerRemaining % 60).padStart(2, '0');
  el.timerDisplay.textContent = `${mins}:${secs}`;
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  el.timerToggleBtn.textContent = 'Start';
}

for (const btn of document.querySelectorAll('.timer-preset')) {
  btn.addEventListener('click', () => {
    stopTimer();
    document.querySelectorAll('.timer-preset').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.timerPreset = Number(btn.dataset.seconds) || 90;
    state.timerRemaining = state.timerPreset;
    updateTimerDisplay();
  });
}

el.timerToggleBtn.addEventListener('click', () => {
  if (state.timerInterval) {
    stopTimer();
    return;
  }
  if (state.timerRemaining <= 0) {
    state.timerRemaining = state.timerPreset;
  }
  el.timerToggleBtn.textContent = 'Pause';
  state.timerInterval = setInterval(() => {
    state.timerRemaining -= 1;
    updateTimerDisplay();
    if (state.timerRemaining <= 0) {
      stopTimer();
      setStatus('Rest timer done — time for your next set!');
    }
  }, 1000);
});

el.timerResetBtn.addEventListener('click', () => {
  stopTimer();
  state.timerRemaining = state.timerPreset;
  updateTimerDisplay();
});

initApp();
