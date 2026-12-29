(function () {
  const VOICE_KEY = 'akhada_voice_v2';
  const IS_FILE = window.location.protocol === 'file:';
  const API_BASE = IS_FILE ? 'https://akhada.code-host.online' : '';
  const APP_HOME = IS_FILE ? 'https://akhada.code-host.online/' : '/';

  // Minimal starter fallback (full 60-voice catalog loads dynamically from /api/voices)
  const STARTER_COACH_VOICES = [
    { id: 'ashwin_en_sports_energetic', name: 'Ashwin', subtitle: 'Strict Hinglish Coach', category: 'coach', gender: 'male', defaultLang: 'hi-IN', vibe: 'No-excuses, tough-love Hinglish gym coach', badge: 'Top Pick', sampleScript: 'Sun! Bahane band kar! Back seedhi rakh, core tight... do aur clean reps nikaal, abhi!' },
    { id: 'ratan_hi_sports', name: 'Ratan', subtitle: 'Strict Hindi Coach', category: 'coach', gender: 'male', defaultLang: 'hi-IN', vibe: 'Bold, no-excuses Indian gym ustad', badge: 'Sports', sampleScript: 'ध्यान दो! कमर सीधी रखो, नीचे पूरा जाओ... और बिना रुके आख़िरी तीन रेप निकालो!' },
    { id: 'kabir_hi_conversational', name: 'Kabir', subtitle: 'Natural Hindi Coach', category: 'natural', gender: 'male', defaultLang: 'hi-IN', vibe: 'Grounded, human-sounding Hindi mentor', badge: 'Top Pick', sampleScript: 'बढ़िया दोस्त... बिल्कुल आराम से, अपनी पीठ सीधी रखो।' }
  ];

  const STARTER_LANGS = [
    { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी' },
    { code: 'en-IN', name: 'English (India)', nativeName: 'English' }
  ];

  const PRESETS = {
    hinglish: { lang: 'hi-IN', text: 'Sun! Bahane band kar! Back seedhi rakh, core tight... do aur clean reps nikaal, abhi! Phone rakh aur set khatam kar!' },
    formfix: { lang: 'hi-IN', text: 'Ruk ja! Yeh kya form hai? Knees andar ja rahe hain! Weight kam kar, chest up rakh... aur slow, clean rep laga!' },
    recovery: { lang: 'hi-IN', text: 'Sirf roti aur chai se muscle nahi banega! Aaj protein poora kar — paneer, dal, ya eggs add kar. Koi bahana nahi!' },
    english: { lang: 'en-IN', text: 'Stop making excuses! Lock your core, drop the ego weight, and give me five clean, controlled reps right now!' }
  };

  const el = (id) => document.getElementById(id);
  const audioEl = el('studioAudio');
  const audioCache = new Map();

  let coachVoices = STARTER_COACH_VOICES.slice();
  let classicVoices = [];
  let activeFilter = 'coach';
  let loadingId = null;
  let playingId = null;
  let scriptEdited = false;
  let playToken = 0;

  let saved = {
    speaker: 'ashwin_en_sports_energetic',
    model: 'bulbul:v4-flash',
    pace: 0.98,
    temperature: 0.65
  };

  el('backLink').href = APP_HOME;
  el('doneLink').href = APP_HOME;

  if (IS_FILE) {
    const badge = el('apiOriginBadge');
    badge.textContent = 'File Preview → Live API';
    badge.classList.add('remote');
  } else {
    fetch('/api/health').then((r) => r.json()).then((h) => {
      const badge = el('apiOriginBadge');
      if (h && h.mode === 'demo') {
        badge.textContent = 'Demo Mode · Browser TTS';
        badge.classList.add('remote');
      } else {
        badge.textContent = 'Live 24 kHz API';
      }
    }).catch(() => {});
  }

  try {
    const raw = localStorage.getItem(VOICE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.speaker) {
        saved.speaker = parsed.speaker;
        saved.model = parsed.model || (parsed.speaker.includes('_') ? 'bulbul:v4-flash' : 'bulbul:v3');
        saved.pace = Number(parsed.pace) || 0.98;
        saved.temperature = Number.isFinite(Number(parsed.temperature)) ? Math.min(1.0, Math.max(0.1, Number(parsed.temperature))) : 0.65;
      }
    }
  } catch {}

  el('paceSlider').value = saved.pace;
  el('paceLabel').textContent = Number(saved.pace).toFixed(2) + 'x';
  el('tempSlider').value = saved.temperature;
  el('tempLabel').textContent = Number(saved.temperature).toFixed(2);

  function setStatus(msg, cls) {
    const s = el('studioStatus');
    s.textContent = msg;
    s.className = 'status-line' + (cls ? ' ' + cls : '');
  }

  function updateSelectedBadge() {
    const displayName = saved.speaker.split('_')[0];
    el('selAvatar').textContent = (displayName || 'S')[0].toUpperCase();
    const modelShort = saved.model === 'bulbul:v4-flash' ? 'v4' : 'v3';
    el('selText').textContent = 'Active: ' + saved.speaker + ' (' + modelShort + ' · ' + Number(saved.pace).toFixed(2) + 'x)';
  }

  function populateLanguages(langs) {
    const sel = el('voiceLang');
    const current = sel.value || 'hi-IN';
    sel.textContent = '';
    langs.forEach((l) => {
      const o = document.createElement('option');
      o.value = l.code;
      o.textContent = l.nativeName + ' · ' + l.name;
      sel.appendChild(o);
    });
    sel.value = langs.some((l) => l.code === current) ? current : 'hi-IN';
  }

  function updateFilterCounts() {
    const coachCount = coachVoices.filter((v) => v.category === 'coach').length;
    const hinglishCount = coachVoices.filter((v) => v.category === 'hinglish').length;
    const naturalCount = coachVoices.filter((v) => v.category === 'natural').length;
    document.querySelector('[data-filter="coach"]').textContent = 'Coach & Hype (' + coachCount + ')';
    document.querySelector('[data-filter="hinglish"]').textContent = 'Hinglish Buddies (' + hinglishCount + ')';
    document.querySelector('[data-filter="natural"]').textContent = 'Natural Hindi & Recovery (' + naturalCount + ')';
    document.querySelector('[data-filter="classic"]').textContent = 'Classic v3 (' + classicVoices.length + ')';
  }

  function getCurrentModelForVoice(voice) {
    return voice.category ? 'bulbul:v4-flash' : 'bulbul:v3';
  }

  async function playVoice(voice, useOwnScript) {
    const myToken = ++playToken;
    const model = getCurrentModelForVoice(voice);
    const text = (useOwnScript && voice.sampleScript)
      ? voice.sampleScript
      : (el('sampleText').value.trim() || voice.sampleScript || PRESETS.hinglish.text);
    const languageCode = (useOwnScript && voice.defaultLang) ? voice.defaultLang : el('voiceLang').value;
    const pace = Number(el('paceSlider').value) || 0.98;
    const temperature = Math.min(1.0, Number(el('tempSlider').value) || 0.65);

    if (useOwnScript && voice.sampleScript) {
      el('sampleText').value = voice.sampleScript;
      if (voice.defaultLang) el('voiceLang').value = voice.defaultLang;
    }

    const cacheKey = [model, voice.id, languageCode, pace.toFixed(2), temperature.toFixed(2), text].join('|');
    loadingId = voice.id;
    playingId = null;
    renderGrid();
    el('playerTitle').textContent = 'Generating ' + voice.name + (voice.subtitle ? ' · ' + voice.subtitle : '') + '…';
    el('playerSub').textContent = (model === 'bulbul:v4-flash' ? 'Bulbul v4 Flash · 24 kHz' : 'Bulbul v3 · 24 kHz') + ' · ' + languageCode;
    setStatus('Generating natural audio for ' + voice.id + '…', '');

    try {
      let src = audioCache.get(cacheKey);
      let fromCache = true;
      if (!src) {
        fromCache = false;
        const res = await fetch(API_BASE + '/api/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, languageCode, speaker: voice.id, model, pace, temperature })
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || ('HTTP ' + res.status));
        }
        const data = await res.json();
        if (myToken !== playToken) return;
        if (!data.ok || !data.speech) throw new Error('Could not synthesize voice.');
        if (data.speech.useBrowserFallback && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          u.lang = languageCode;
          u.onend = () => { if (myToken === playToken) { playingId = null; renderGrid(); } };
          window.speechSynthesis.speak(u);
          playingId = voice.id;
          loadingId = null;
          el('playerTitle').textContent = voice.name + ' (Demo Browser TTS)';
          el('playerSub').textContent = 'Add SARVAM_API_KEY for live Bulbul 24 kHz audio';
          setStatus('Demo mode preview via browser speech synthesis.', 'ok');
          renderGrid();
          return;
        }
        if (!data.speech.audioBase64) throw new Error('No audio returned — check SARVAM_API_KEY on server.');
        src = 'data:' + (data.speech.mimeType || 'audio/wav') + ';base64,' + data.speech.audioBase64;
        if (audioCache.size >= 20) audioCache.delete(audioCache.keys().next().value);
        audioCache.set(cacheKey, src);
      }

      if (myToken !== playToken) return;
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      audioEl.src = src;
      await audioEl.play();
      if (myToken !== playToken) return;
      playingId = voice.id;
      loadingId = null;
      el('playerTitle').textContent = voice.name + (voice.subtitle ? ' · ' + voice.subtitle : '');
      el('playerSub').textContent = (model === 'bulbul:v4-flash' ? 'Bulbul v4 Flash' : 'Bulbul v3') + ' · ' + languageCode + ' · ' + pace.toFixed(2) + 'x' + (fromCache ? ' (cached)' : '');
      setStatus('Playing ' + voice.id + (fromCache ? ' (instant cache)' : ' (live 24 kHz)') + '.', 'ok');
      renderGrid();
    } catch (err) {
      if (myToken !== playToken) return;
      loadingId = null;
      playingId = null;
      el('playerTitle').textContent = 'Could not play ' + voice.name;
      el('playerSub').textContent = err.message || 'Check connection and retry';
      setStatus('Error: ' + err.message, 'error');
      renderGrid();
    }
  }

  function selectVoice(voice) {
    const model = getCurrentModelForVoice(voice);
    saved = {
      speaker: voice.id,
      model,
      pace: Number(el('paceSlider').value) || 0.98,
      temperature: Math.min(1.0, Number(el('tempSlider').value) || 0.65)
    };
    try { localStorage.setItem(VOICE_KEY, JSON.stringify(saved)); } catch {}
    updateSelectedBadge();
    renderGrid();
    setStatus('Saved ' + voice.name + ' (' + model + ') as your default Akhada coach voice!', 'ok');
  }

  function renderGrid() {
    const grid = el('voicesGrid');
    grid.textContent = '';
    const q = (el('voiceSearch').value || '').trim().toLowerCase();
    const list = activeFilter === 'classic'
      ? classicVoices
      : coachVoices.filter((v) => v.category === activeFilter);
    const filtered = q
      ? list.filter((v) => (v.name + ' ' + v.id + ' ' + (v.subtitle || '') + ' ' + (v.vibe || '') + ' ' + (v.tag || '')).toLowerCase().includes(q))
      : list;

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No voices matched "' + q + '".';
      grid.appendChild(empty);
      return;
    }

    filtered.forEach((v) => {
      const isV4 = Boolean(v.category);
      const gender = v.gender || v.group || 'male';
      const card = document.createElement('article');
      card.className = 'voice-card ' + gender + (saved.speaker === v.id ? ' selected' : '') + (playingId === v.id ? ' playing' : '');

      const head = document.createElement('div');
      head.className = 'voice-head';
      const avatar = document.createElement('div');
      avatar.className = 'v-avatar';
      avatar.textContent = v.name[0];

      const meta = document.createElement('div');
      meta.className = 'voice-meta';
      const h3 = document.createElement('h3');
      h3.textContent = v.name;

      if (v.badge === 'Top Pick') {
        const b = document.createElement('span'); b.className = 'pick-badge top'; b.textContent = 'TOP PICK'; h3.appendChild(b);
      } else if (isV4) {
        const b = document.createElement('span'); b.className = 'pick-badge v4'; b.textContent = (v.badge || 'v4').toUpperCase(); h3.appendChild(b);
      } else if (v.tag) {
        const b = document.createElement('span'); b.className = 'pick-badge'; b.textContent = v.tag.toUpperCase(); h3.appendChild(b);
      }

      meta.appendChild(h3);
      if (v.subtitle) {
        const sub = document.createElement('div'); sub.className = 'voice-sub'; sub.textContent = v.subtitle; meta.appendChild(sub);
      }

      const eq = document.createElement('div');
      eq.className = 'eq'; eq.setAttribute('aria-hidden', 'true');
      eq.innerHTML = '<i></i><i></i><i></i><i></i>';

      head.append(avatar, meta, eq);
      card.appendChild(head);

      if (v.vibe) {
        const vibe = document.createElement('p'); vibe.className = 'voice-vibe'; vibe.textContent = v.vibe; card.appendChild(vibe);
      }

      const idEl = document.createElement('span');
      idEl.className = 'voice-id';
      idEl.textContent = v.id + ' · ' + (isV4 ? 'v4-flash' : 'v3');
      card.appendChild(idEl);

      const actions = document.createElement('div');
      actions.className = 'voice-actions';
      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'btn ' + (playingId === v.id ? 'btn-teal' : 'btn-secondary');
      playBtn.disabled = loadingId === v.id;
      playBtn.textContent = loadingId === v.id ? 'Loading…' : (playingId === v.id ? 'Playing…' : '▶ Play');
      playBtn.addEventListener('click', () => playVoice(v, isV4 && !scriptEdited));

      const useBtn = document.createElement('button');
      useBtn.type = 'button';
      useBtn.className = 'btn ' + (saved.speaker === v.id ? 'btn-primary' : 'btn-dark');
      useBtn.textContent = saved.speaker === v.id ? '✓ Coach' : 'Use as Coach';
      useBtn.addEventListener('click', () => selectVoice(v));

      actions.append(playBtn, useBtn);
      card.appendChild(actions);
      grid.appendChild(card);
    });
  }

  audioEl.addEventListener('ended', () => { playingId = null; renderGrid(); });
  audioEl.addEventListener('pause', () => { if (playingId) { playingId = null; renderGrid(); } });

  el('sampleText').addEventListener('input', () => { scriptEdited = true; });
  el('paceSlider').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    el('paceLabel').textContent = v.toFixed(2) + 'x';
    saved.pace = v;
    updateSelectedBadge();
  });
  el('tempSlider').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    el('tempLabel').textContent = v.toFixed(2);
    saved.temperature = v;
  });

  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      el('voiceSearch').value = '';
      renderGrid();
    });
  });

  el('voiceSearch').addEventListener('input', renderGrid);

  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      el('sampleText').value = p.text;
      el('voiceLang').value = p.lang;
      scriptEdited = true;
      setStatus('Loaded "' + btn.textContent + '" script — tap ▶ Play on any voice.', '');
    });
  });

  document.querySelectorAll('[data-quick-play]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const voice = coachVoices.find((v) => v.id === btn.dataset.quickPlay);
      if (voice) {
        scriptEdited = false;
        playVoice(voice, true);
      }
    });
  });

  populateLanguages(STARTER_LANGS);
  updateFilterCounts();
  updateSelectedBadge();
  renderGrid();

  Promise.all([
    fetch(API_BASE + '/api/voices').then((r) => r.json()).catch(() => null),
    fetch(API_BASE + '/api/languages').then((r) => r.json()).catch(() => null)
  ]).then(([vData, lData]) => {
    if (vData && vData.ok) {
      if (Array.isArray(vData.coachVoices) && vData.coachVoices.length) coachVoices = vData.coachVoices;
      if (Array.isArray(vData.classicVoices) && vData.classicVoices.length) classicVoices = vData.classicVoices;
      else if (Array.isArray(vData.speakers) && vData.speakers.length) classicVoices = vData.speakers;
      updateFilterCounts();
      renderGrid();
    }
    if (lData && lData.ok && Array.isArray(lData.languages) && lData.languages.length) {
      populateLanguages(lData.languages);
    }
  });
})();
