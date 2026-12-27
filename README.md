# Akhada — Multilingual Indian Gym Spotter, Camera Form Checker & Desi Diet Coach

Built for the **Sarvam Year-End Hackathon (Resolution 02: Hit the Gym)**.

**Live App:** [https://akhada.code-host.online](https://akhada.code-host.online)  
**Demo Video (narrated with Sarvam Bulbul v3):** [Watch on X](https://x.com/ChetanX1708/status/2136870889543352421)  
**Public Repo:** [https://github.com/sonawane-chetan/akhada](https://github.com/sonawane-chetan/akhada)

---

## Screenshots

| Dashboard & Health Essentials | Fitness Analytics | 22-Exercise Form Check |
| :---: | :---: | :---: |
| ![Akhada Dashboard](docs/dashboard.png) | ![Akhada Fitness Analytics](docs/analytics.png) | ![Akhada Form Check](docs/formcheck.png) |

---

## What Makes Akhada Different

Most fitness apps are English-only and expect Western diets like chicken and broccoli. **Akhada** is built for everyday Indian gym-goers and beginners on **both PC and Mobile** — warm minimal terracotta UI, floating pill navigation with spring-animated transitions, **10 Indian languages**, and **5 Sarvam AI APIs** at the core of every workflow:

1. **Dashboard & Health Status Essentials** — Sign in, enter DOB / weight / height / goal, and automatically see Age, BMI & healthy weight range, safe max heart rate & cardio zone (`60–80%`), BMR, recommended daily steps, and interactive hydration tracking (`+1 Glass 250ml`).
2. **Personal Fitness Analytics (`D / W / M`)** — Circular progress rings (Weekly Cardio km, Workouts & Camera Sets, Hydration), smooth dual area burn curves, 7-day rounded distance bars with dashed goal line, activity split donut, and weight trend logger (`+ Log kg`).
3. **Camera Form Check — 22 Gym & Home Exercises** — Live **MediaPipe Pose Landmarker** skeleton overlay with real-time joint coordinates (`x, y`), angles (`°`), active joint callout pill on canvas, per-exercise rep counting (normal flexion, overhead/abduction, and isometric Plank holds), **Simulate Demo Set** fallback (works with or without a webcam), and post-set **Hinglish injury-risk feedback** (*what went wrong + what damage could happen*) via **Sarvam 105B + Sarvam Prism + Bulbul v3**.
4. **Cardio & GPS Run Tracker** — Live browser GPS (`Haversine` distance) + indoor treadmill timer fallback, personalized daily km target calculated from profile & BMI, manual run logger, pace (`min/km`), calories burned, and history.
5. **Personalized Fit & Desi Diet Plans** — One-click **4-day Gym or Home workout split** + **4 Indian home-friendly meals** (*dal, roti, poha, besan chilla, paneer bhurji, soya pulao, curd, eggs*), tailored to Veg / Eggetarian / Non-Veg and translatable into 10 Indian languages via **Mayura v1**.
6. **Hinglish Buddy** — Dedicated motivating gym-bro chat (`Saaras` voice input + `Sarvam 105B` Hinglish replies + `Bulbul v3` audio playback) with quick hype chips.
7. **Workout Music & Spotify** — 4 workout-mood auto-switching Spotify embeds (`Heavy Lift`, `HIIT/Cardio`, `Warm-up`, `Cooldown`), built-in Web Audio BPM beat toggle, **paste/save your own Spotify playlist link**, and `.txt`/`.csv` tracklist upload.

---

## 5 Sarvam AI Products Integrated

| Product | Model / Endpoint | Role in Akhada | Source Pointer |
| :--- | :--- | :--- | :--- |
| **Sarvam 105B** | `sarvam-105b` (`POST /v1/chat/completions`) | Multilingual coaching, desi macros, 4-day Fit & Diet Plans, Hinglish Buddy & post-set form/injury feedback | [`src/sarvam.js`](src/sarvam.js) (`coachWithSarvam105B`, `generatePersonalizedPlan`, `analyzeFormSetWithSarvam`, `buddyChatHinglish`) |
| **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | Decisions API returning calibrated probabilities (`push_heavier`, `maintain`, `deload`, `rest_day`) & injury risk | [`src/sarvam.js`](src/sarvam.js) (`evaluateReadinessWithPrism`) |
| **Saaras** | `saaras:v4` (`POST /speech-to-text`) | Hands-free voice logging & buddy voice messages across 10 Indian languages | [`src/sarvam.js`](src/sarvam.js) (`transcribeWithSaaras`) |
| **Bulbul** | `bulbul:v3` (`POST /text-to-speech`) | Spoken coaching cues, post-set feedback & Hinglish Buddy playback (speaker `priya` / `aditya`) | [`src/sarvam.js`](src/sarvam.js) (`speakWithBulbul`) |
| **Mayura / Sarvam Translate** | `mayura:v1` (`POST /translate`) | Translates coaching cues & workout/diet plan summaries across 10 Indian languages & English | [`src/sarvam.js`](src/sarvam.js) (`translateWithMayura`) |

---

## 10 Indian Languages Supported (+ English)

Defined in [`src/languages.js`](src/languages.js):  
`hi-IN` (Hindi) · `ta-IN` (Tamil) · `te-IN` (Telugu) · `kn-IN` (Kannada) · `ml-IN` (Malayalam) · `mr-IN` (Marathi) · `bn-IN` (Bengali) · `gu-IN` (Gujarati) · `pa-IN` (Punjabi) · `od-IN` (Odia) · *plus `en-IN` (English India)*.

---

## System Architecture

```mermaid
flowchart TD
    A["Athlete (Gym / Home / Run)"] --> B["Akhada Frontend\n(HTML, CSS, JS + MediaPipe Pose + GPS + Spotify)"]
    B -->|"1. Voice / Text / Form Angles"| C["Node.js Backend\n(server.js — Zero Dependencies)"]
    C --> D["Saaras v4 (STT · 10 Languages)"]
    C --> E["Sarvam 105B (Coach · Plans · Buddy · Injury Review)"]
    C --> F["Sarvam Prism (Readiness & Injury Risk)"]
    C --> G["Bulbul v3 (Spoken Audio Cues)"]
    C --> H["Mayura v1 (Cross-Language Translation)"]
    D & E & F & G & H --> C
    C -->|"2. Reply + Probabilities + Audio"| B
    B <--> I["Browser LocalStorage (Profile · Logs · Runs · Weights · Streak)"]
```

---

## Local Setup (Zero npm Dependencies!)

Requires **Node.js 20+** (uses built-in `http`, `fetch`, `FormData`, `Blob`).

```bash
git clone https://github.com/sonawane-chetan/akhada.git
cd akhada
cp .env.example .env
# Add your Indus API key: https://indus.sarvam.ai/key-management
node server.js
```
Open `http://localhost:3000`.  
*(Without `SARVAM_API_KEY`, Akhada runs cleanly in **Demo Mode** so anyone can explore every view immediately.)*

---

## API Routes

| Route | Method | Description |
| :--- | :---: | :--- |
| `/api/health` | `GET` | Server health, mode (`live` / `demo`), product & language counts |
| `/api/languages` | `GET` | All 10 Indian languages + `en-IN` |
| `/api/coach` | `POST` | Runs **Sarvam 105B** + **Sarvam Prism** in parallel for text logs |
| `/api/voice-log` | `POST` | Chains **Saaras STT → Sarvam 105B → Sarvam Prism** |
| `/api/form-analyze` | `POST` | Post-set biomechanics & injury-risk analysis (**105B + Prism**) |
| `/api/plan` | `POST` | Generates 4-day Gym/Home split & Desi Diet Plan (**Sarvam 105B**) |
| `/api/buddy` | `POST` | Hinglish Buddy motivational chat (**Sarvam 105B**) |
| `/api/readiness` | `POST` | Standalone calibrated readiness check (**Sarvam Prism**) |
| `/api/speak` | `POST` | Synthesizes spoken audio (**Bulbul v3**) |
| `/api/translate` | `POST` | Translates text across Indian languages (**Mayura v1**) |

---

## Hackathon Progress

- **Day 1 (Dec 25):** Core Stage 1 app, 5 Sarvam APIs live, 10 languages, GitHub repo & CodeHost deploy.
- **Day 2 (Dec 26):** Full warm terracotta UI redesign (PC + Mobile), smooth sliding nav pill, Sign-In & Profile, Fit & Desi Diet Plans, 22-exercise MediaPipe Pose Form Check, Cardio & GPS Run Tracker, Health Status Essentials, Fitness Analytics dashboard, Hinglish Buddy, Spotify playlists & Bulbul v3 demo video.
- **Day 3 (Dec 27):** Updated README with live screenshots & full architecture docs, submitted detailed Sarvam product feedback (+10 pts), and preparing for Days 4–5 polish & final submission.
