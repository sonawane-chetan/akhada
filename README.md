# Akhada — Multilingual Indian Gym Spotter & Desi Nutrition Logger

Built for the **Sarvam Year-End Hackathon (Resolution 02: Hit the Gym)**.

**Akhada** helps everyday Indian gym-goers and beginners stay consistent by letting them log workouts and home-cooked Indian meals (*dal, roti, poha, idli, paneer, ragi, eggs*) by **voice or text in 10 Indian languages**, receive grounded coaching cues, check calibrated **readiness & injury-risk probabilities**, listen to spoken guidance between sets, and track rest timers and daily habit streaks.

---

## System Design Diagram

```mermaid
flowchart LR
    U["User (Gym Floor / Kitchen)"] --> UI["Akhada Web App\n(Voice, Text, Timer, Streak)"]
    UI --> API["Node.js Server\n(server.js)"]

    API -->|"POST /speech-to-text\n(saaras:v4)"| SAARAS["Saaras STT\n10 Indian Languages"]
    API -->|"POST /v1/chat/completions\n(sarvam-105b)"| LLM["Sarvam 105B\nCoaching & Desi Macros"]
    API -->|"POST /v2/systemone\n(sarvam-prism)"| PRISM["Sarvam Prism\nReadiness & Injury Risk"]
    API -->|"POST /text-to-speech\n(bulbul:v3)"| BULBUL["Bulbul TTS\nSpoken Cues"]
    API -->|"POST /translate\n(mayura:v1)"| MAYURA["Mayura Translate\nCross-Language Output"]

    SAARAS --> API
    LLM --> API
    PRISM --> API
    BULBUL --> API
    MAYURA --> API
    API --> UI
```

---

## 5 Sarvam AI Products Integrated

| Product | Model / Endpoint | Role in Akhada | Source Pointer |
| :--- | :--- | :--- | :--- |
| **Sarvam 105B** | `sarvam-105b` (`POST /v1/chat/completions`) | Multilingual workout coaching, form cues & desi food protein estimates | [`src/sarvam.js`](src/sarvam.js) (`coachWithSarvam105B`) |
| **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | Decisions API returning calibrated probabilities (`push_heavier`, `maintain`, `deload`, `rest_day`) & injury risk | [`src/sarvam.js`](src/sarvam.js) (`evaluateReadinessWithPrism`) |
| **Saaras** | `saaras:v4` (`POST /speech-to-text`) | Hands-free voice transcription of gym sets & meals | [`src/sarvam.js`](src/sarvam.js) (`transcribeWithSaaras`) |
| **Bulbul** | `bulbul:v3` (`POST /text-to-speech`) | Natural spoken voice cues in the selected Indian language | [`src/sarvam.js`](src/sarvam.js) (`speakWithBulbul`) |
| **Mayura / Sarvam Translate** | `mayura:v1` (`POST /translate`) | Translates workout coaching notes across Indian languages & English | [`src/sarvam.js`](src/sarvam.js) (`translateWithMayura`) |

---

## 10 Indian Languages Supported (+ English)

Defined in [`src/languages.js`](src/languages.js):
1. Hindi (`hi-IN`) — हिन्दी
2. Tamil (`ta-IN`) — தமிழ்
3. Telugu (`te-IN`) — తెలుగు
4. Kannada (`kn-IN`) — ಕನ್ನಡ
5. Malayalam (`ml-IN`) — മലയാളം
6. Marathi (`mr-IN`) — मराठी
7. Bengali (`bn-IN`) — বাংলা
8. Gujarati (`gu-IN`) — ગુજરાતી
9. Punjabi (`pa-IN`) — ਪੰਜਾਬੀ
10. Odia (`od-IN`) — ଓଡ଼ିଆ
*(Plus `en-IN` — English India)*

---

## Local Setup (Zero Dependencies!)

Requires **Node.js 20+** (uses built-in `http`, `fetch`, `FormData`, `Blob` — no `npm install` needed).

1. **Clone the repository:**
   ```bash
   git clone <your-public-github-repo-url>
   cd akhada
   ```
2. **Create your `.env` file:**
   ```bash
   cp .env.example .env
   ```
   Add your API key from the Sarvam Indus dashboard:
   `https://indus.sarvam.ai/key-management`
   ```env
   SARVAM_API_KEY=your_real_key_here
   PORT=3000
   ```
   *(If `SARVAM_API_KEY` is omitted, Akhada runs cleanly in **Demo Mode** with realistic structured previews so anyone can test the UI immediately.)*
3. **Start the server:**
   ```bash
   node server.js
   ```
4. **Open in browser:**
   `http://localhost:3000`

---

## API Routes

- `GET /api/health` — Returns mode (`live` / `demo`), integrated Sarvam products, and language count.
- `GET /api/languages` — Lists all 10 supported Indian languages + `en-IN`.
- `POST /api/coach` — Runs **Sarvam 105B** + **Sarvam Prism** in parallel for a text workout/meal log.
- `POST /api/readiness` — Runs **Sarvam Prism** alone for quick fatigue/readiness scoring.
- `POST /api/voice-log` — Runs **Saaras STT** → **Sarvam 105B** → **Sarvam Prism** for voice recordings.
- `POST /api/speak` — Synthesizes spoken audio via **Bulbul TTS**.
- `POST /api/translate` — Translates coaching output via **Mayura**.

---

## 5-Day Hackathon Roadmap

- **Day 1 (Dec 25 — Stage 1 Complete):** Core **Akhada** web app with all 5 Sarvam APIs, 10 Indian languages, rest timer, local streak tracker, system design diagram, and setup README.
- **Day 2 (Dec 26):** Add structured set/rep/weight history & progressive overload chart + live deployment URL.
- **Day 3 (Dec 27):** Add **Document AI** (`Sarvam Vision`) to parse blood test reports, gym diet charts, and nutrition labels.
- **Day 4 (Dec 28):** Add daily accountability voice check-in flow + 15-minute fallback home workouts + mobile polish.
- **Day 5 (Dec 29):** Record demo video, finalize README, submit product feedback form, and submit final entry before 12:00 AM IST Dec 30.
