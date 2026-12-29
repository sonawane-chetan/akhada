# Akhada — Multilingual Indian Gym Spotter, Camera Form Checker & Desi Diet Coach

![CI](https://github.com/sonawane-chetan/akhada/actions/workflows/ci.yml/badge.svg)

Built for the **Sarvam Year-End Hackathon (Resolution 02: Hit the Gym)**.

**Live App:** [https://akhada.code-host.online](https://akhada.code-host.online)  
**Voice Studio (23 v4-Flash Coaches + 37 v3 Voices):** [https://akhada.code-host.online/voices](https://akhada.code-host.online/voices)  
**Demo Video:** [Watch on X](https://x.com/ChetanX1708/status/2136870889543352421)  
**Public Repo:** [https://github.com/sonawane-chetan/akhada](https://github.com/sonawane-chetan/akhada)

---

> *Note: Live UI uses the matte black & crimson red gym theme ([akhada.code-host.online](https://akhada.code-host.online)) and local browser storage (`localStorage`) for instant, frictionless demo sign-in.*

## What Makes Akhada Different

Most fitness apps are English-only and expect Western diets like chicken and broccoli. **Akhada** is built for everyday Indian gym-goers, home athletes, and sports players on **both PC and Mobile** — sleek **matte black & crimson red gym UI**, floating pill navigation with spring-animated transitions, **10 Indian languages**, and **5 Sarvam AI APIs** powering every workflow under the hood:

1. **Amit Bhai — Strict Hinglish Coach with Animated Mascot Face** — Indian gym ustad with selectable **`Strict | Hype | Calm`** modes (`Saaras` voice input via `/api/transcribe` + `Sarvam 105B` complete Hinglish coaching + `Bulbul v4 Flash` audio playback) featuring a custom stylized SVG mascot face with blinking eyes, pulsing speaking ring, and live mouth animation synced to audio playback.
2. **Bulbul v4 Flash Voice Studio (`/voices`)** — Expressive **24 kHz WAV** coach voices tuned with `enable_preprocessing: true`, pace & warmth sliders, audio caching, matching matte black & crimson red theme, and our **smart English/Hinglish pronunciation router** (`prepareTtsInput` in [`src/sarvam.js`](src/sarvam.js)):
   - Preserves explicitly selected non-Hindi Indian languages (`ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `bn-IN`, `gu-IN`, `pa-IN`, `od-IN`) even for Romanized text.
   - Pure English text automatically routes to **`en-IN`** (never corrupted by Hindi phonetics).
   - Romanized Hinglish maps Hindi words (`सुन`, `बहाने`, `बंद`, `कर`, `सीधी`, `रख`, `निकाल`, `अभी`, etc.) to Devanagari while preserving English gym terms (`Back`, `core`, `tight`, `clean`, `reps`).
3. **32-Exercise Form Check + Interactive 3D Sketchfab Models** — Toggle between **3D Model Guide** (26 unique animated Sketchfab WebGL models mapped across all **12 Gym, 10 Home & 10 Sports drills** including Cricket, Kabaddi, Football, Wrestling, Basketball & Badminton) and **Live Camera & Pose** (MediaPipe Pose Landmarker with 3D-shaded mannequin, joint angles, raw `(x, y)` drawer, **Simulate Demo Set** fallback, and parallel **Sarvam 105B + Prism** injury analysis).
4. **Grouped Desi Meal Tracker & Fit/Diet Plans** — Dark grouped meal tracker (`Yesterday / Today / Tomorrow`) with colored meal categories (`Breakfast`, `Lunch`, `Dinner`, `Snacks`), inline Desi dish thumbnails, color-coded `P / C / F / fibre` macros, live `− / qty / +` serving steppers, inline `+ Add` drawer with quick Desi presets, and weighted calorie/macro splits generated from your Profile (**Gym / Home / Sports**).
5. **Cardio, Strava-Style Route Map & Health Essentials** — Live browser GPS (`Haversine` distance) + indoor timer fallback, personalized daily km goal, interactive route trace with elevation profile & accurate `m:ss` km splits, BMI/max HR/BMR health strip, and `+250ml` hydration tracker.
6. **Athlete Profile — Muscle Rank Heatmap & PRs** — Front + Back anatomical SVG silhouettes showing **Your Level** (`Wood / Bronze / Gold` muscle tiers contributing to 5 overall athlete ranks: `Wood → Bronze → Silver → Gold → Crimson`) and **Trained Areas (`This Week / Last Week`)**, plus ranked **Best Runs** and **Best Sets Done** cards.
7. **Workout Music & Spotify** — 4 workout-mood 3D flip flashcards (`Heavy Lift`, `HIIT/Cardio`, `Warm-up`, `Cooldown`), built-in Web Audio BPM beat toggle, **paste/save your own Spotify playlist link**, and `.txt`/`.csv` tracklist upload.

---

## Key Engineering Highlights

- **Zero Runtime Dependencies:** Pure Node.js ESM (`http`, `fetch`, `FormData`, `Blob`) with clean separation between `createAppServer()` in [`server.js`](server.js), AI orchestration in [`src/sarvam.js`](src/sarvam.js), language/voice catalogs in [`src/languages.js`](src/languages.js), and biomechanics in [`public/pose.js`](public/pose.js).
- **Auto English / Hinglish Pronunciation Router:** `naturalizeSpeechText()` + `prepareTtsInput()` expand gym shorthand (`3x10` → `3 sets of 10`, `60kg` → `60 kilo`, `90s` → `90 seconds`) and auto-select `en-IN` vs Devanagari-mapped `hi-IN` for crystal-clear `bulbul:v4-flash` delivery (`ashwin_en_sports_energetic`, `pace: 0.98`, `temperature: 0.65`, `24 kHz`).
- **32-Exercise Smooth Kinematics Engine:** Cosine-interpolated landmark simulations (`buildSimulatedFrame`, indices `0–28`), 3D-shaded mannequin rendering, per-exercise joint angle evaluation (`evaluateLandmarks`), and verified animated **Sketchfab 3D WebGL model embeds** across Gym (12), Home (10), and Sports (10).
- **Hardened API Proxy:** Per-IP sliding-window rate limiting (`60 req/min`), split payload limits (`128 KB` JSON text / `12 MB` audio only), allowed-origin CORS, security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), `AbortSignal.timeout()` with transient retry/backoff, and `Promise.allSettled` fault isolation between Sarvam 105B and Prism.
- **Calibrated Readiness Scoring:** Parallel **Sarvam Prism** (`/v2/systemone`) calls return structured probability distributions (`push_heavier`, `maintain`, `deload`, `rest_day`) and injury risk flags alongside every coaching and post-set analysis request.
- **Clean Standalone UI:** Hackathon badges and internal API labels stripped from the user-facing app so athletes get a focused, distraction-free experience while all 5 Sarvam APIs run live behind the scenes.

---

## 5 Sarvam AI Products Integrated

| Product | Model / Endpoint | Role in Akhada | Source Pointer |
| :--- | :--- | :--- | :--- |
| **Sarvam 105B** | `sarvam-105b` (`POST /v1/chat/completions`) | Strict coaching (**Amit Bhai**), desi macros, 4-day Fit & Diet Plans & post-set form/injury feedback | [`src/sarvam.js`](src/sarvam.js) (`coachWithSarvam105B`, `generatePersonalizedPlan`, `analyzeFormSetWithSarvam`, `buddyChatHinglish`) |
| **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | Decisions API returning calibrated probabilities (`push_heavier`, `maintain`, `deload`, `rest_day`) & injury risk | [`src/sarvam.js`](src/sarvam.js) (`evaluateReadinessWithPrism`) |
| **Saaras** | `saaras:v4` (`POST /speech-to-text`) | Hands-free voice logging & Amit Bhai voice messages across 10 Indian languages | [`src/sarvam.js`](src/sarvam.js) (`transcribeWithSaaras`) |
| **Bulbul** | `bulbul:v4-flash` (default) & `bulbul:v3` (`POST /text-to-speech`) | 24 kHz spoken coaching cues with `enable_preprocessing`, auto English/Hinglish routing & 60 selectable voices (`ashwin_en_sports_energetic` default) | [`src/sarvam.js`](src/sarvam.js) (`speakWithBulbul`, `prepareTtsInput`, `naturalizeSpeechText`) |
| **Mayura / Sarvam Translate** | `mayura:v1` (`POST /translate`) | Translates coaching cues & workout/diet plan summaries across 10 Indian languages & English | [`src/sarvam.js`](src/sarvam.js) (`translateWithMayura`) |

---

## 10 Indian Languages Supported (+ English)

Defined in [`src/languages.js`](src/languages.js):  
`hi-IN` (Hindi) · `ta-IN` (Tamil) · `te-IN` (Telugu) · `kn-IN` (Kannada) · `ml-IN` (Malayalam) · `mr-IN` (Marathi) · `bn-IN` (Bengali) · `gu-IN` (Gujarati) · `pa-IN` (Punjabi) · `od-IN` (Odia) · *plus `en-IN` (English India)*.

---

## System Architecture

```mermaid
flowchart TD
    A["Athlete (Gym / Home / Run)"] --> B["Akhada Frontend\n(Amit Bhai SVG · MediaPipe Pose · GPS · Spotify)"]
    B -->|"1. Voice / Text / Form Angles"| C["Node.js Backend\n(server.js — Zero Dependencies)"]
    C --> D["Saaras v4 (STT · 10 Languages)"]
    C --> E["Sarvam 105B (Amit Bhai · Plans · Injury Review)"]
    C --> F["Sarvam Prism (Readiness & Injury Risk)"]
    C --> G["Bulbul v4 Flash (24 kHz + Auto Pronunciation Router)"]
    C --> H["Mayura v1 (Cross-Language Translation)"]
    D & E & F & G & H --> C
    C -->|"2. Reply + Probabilities + Audio"| B
    B <--> I["Browser LocalStorage (Profile · Logs · Runs · Weights · Voice)"]
```

---

## Local Setup (Zero npm Dependencies!)

Requires **Node.js 20+** (uses built-in `http`, `fetch`, `FormData`, `Blob`, and `node:test`).

```bash
git clone https://github.com/sonawane-chetan/akhada.git
cd akhada
cp .env.example .env
# Add your Indus API key: https://indus.sarvam.ai/key-management
node server.js
```

Open `http://localhost:3000` (and `http://localhost:3000/voices` for the Voice Studio).  
*(Without `SARVAM_API_KEY`, Akhada runs cleanly in **Demo Mode** so anyone can explore every view immediately.)*

---

## Automated Tests & CI

Zero-dependency unit, biomechanics, and HTTP smoke tests live in [`tests/akhada.test.js`](tests/akhada.test.js) and run automatically on every push via [GitHub Actions CI](.github/workflows/ci.yml):

```bash
node --test tests/akhada.test.js
# or: npm test
```

What is verified:
- **Catalogs:** All 10 Indian languages + `en-IN`, all 5 Sarvam products, 23 `bulbul:v4-flash` coach personas, and 37 classic `bulbul:v3` voices.
- **Pronunciation Router:** Gym shorthand expansion, pure English auto-routing to `en-IN` (with ambiguous-word guard), Devanagari mapping for Romanized Hinglish, and Indic script preservation.
- **32-Exercise Pose Engine:** Every single gym, home & sports exercise generates valid landmark frames (indices `0–28`) and finite joint angles across motion phases (`t = 0, 0.5, 1.0`).
- **HTTP API & Views:** `/api/health`, `/api/languages`, `/api/voices`, `/` (Amit Bhai & mascot SVG), `/voices`, and HTTP `400` validation guards.

---

## API Routes

| Route | Method | Description |
| :--- | :---: | :--- |
| `/api/health` | `GET` | Server health, mode (`live` / `demo`), product & language counts |
| `/api/languages` | `GET` | All 10 Indian languages + `en-IN` |
| `/api/voices` | `GET` | Curated **Bulbul v4 Flash** coach personas (`23`) + classic `bulbul:v3` (`37`) |
| `/voices` | `GET` | Interactive **Bulbul v4 Flash Voice Studio** UI |
| `/api/coach` | `POST` | Runs **Sarvam 105B** + **Sarvam Prism** in parallel for text logs |
| `/api/transcribe` | `POST` | Lightweight **Saaras v4** STT-only transcription for Amit Bhai voice messages |
| `/api/voice-log` | `POST` | Chains **Saaras STT → Sarvam 105B → Sarvam Prism** (`Promise.allSettled`) |
| `/api/form-analyze` | `POST` | Post-set biomechanics & injury-risk analysis (**105B + Prism**) |
| `/api/plan` | `POST` | Generates 4-day Gym/Home split & Desi Diet Plan (**Sarvam 105B**) |
| `/api/buddy` | `POST` | Strict **Amit Bhai** Hinglish coaching chat (**Sarvam 105B**) |
| `/api/readiness` | `POST` | Standalone calibrated readiness check (**Sarvam Prism**) |
| `/api/speak` | `POST` | Synthesizes 24 kHz spoken audio (**Bulbul v4 Flash / v3**) with auto pronunciation routing |
| `/api/translate` | `POST` | Translates text across Indian languages (**Mayura v1**) |

---

## Hackathon Progress

- **Day 1 (Dec 25):** Core Stage 1 app, 5 Sarvam APIs live, 10 languages, GitHub repo & CodeHost deploy.
- **Day 2 (Dec 26):** Full warm terracotta UI redesign (PC + Mobile), smooth sliding nav pill, Sign-In & Profile, Fit & Desi Diet Plans, 22-exercise MediaPipe Pose Form Check, Cardio & GPS Run Tracker, Health Status Essentials, Fitness Analytics dashboard, Spotify playlists & demo video.
- **Day 3 (Dec 27):** Upgraded TTS to **`bulbul:v4-flash`** (24 kHz, 23 expressive coach personas + Voice Studio `/voices`), tuned **Ashwin** strict Hinglish coach with auto English/Hinglish pronunciation routing, introduced **Amit Bhai** with animated SVG mascot face, cleaned distraction-free UI, added **automated test suite (`node --test`) + GitHub Actions CI**, and submitted detailed Sarvam product feedback.
- **Day 4–5 (Dec 28–29):** Added **Sports Training section** (10 drills + 5-meal Indian athlete diet), redesigned app in **matte black & crimson red gym theme**, integrated **32 exercises with 26 unique animated 3D Sketchfab models** in Form Check, rebuilt **Desi Diet Tracker** with grouped daily buckets & macro steppers, added **Profile Muscle Rank anatomy heatmap & Best Runs/Sets**, restyled `/voices` to match (with live `/api/health` badge & Demo TTS fallback), set **`sarvam-105b` `reasoning_effort: null`** for complete low-latency replies, hardened CSP/MIME/prompt-bounds/speaker-model validation, removed synthetic analytics baselines, eliminated camera/mic resource leaks, and added a Node `vm` frontend boot test in CI.

> *Note: Screenshots in `docs/` are from the initial Day-2 build; visit the [live app](https://akhada.code-host.online) for the current matte black & crimson red UI. Sign-in uses local browser storage (`localStorage`) for instant, frictionless demo access.*
