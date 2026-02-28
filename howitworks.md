# How It Works: Now Prepare (NP)

**Now Prepare** is an AI-powered Investor Relations (IR) and Executive Practice Platform. It has two audiences: IR teams who manage investor events and Q&A materials, and executives who practice responding to investor questions through realistic AI-driven mock interview sessions.

---

## UX Description

### Two User Roles

The application is organized around two distinct roles, each with its own navigation and workflow.

#### IR Team (Investor Relations Admin / Member)

IR users access the app at `/ir` and navigate across eight sections via a persistent sidebar:

1. **Dashboard** — A high-level overview: upcoming events, total questions in the Q&A bank, completed practice sessions, and team metrics.
2. **Events** — Create and manage investor events (earnings calls, analyst days, investor conferences). Each event shows its date, type, location, and preparation status as a percentage.
3. **Documents** — Upload investor materials (PDFs, presentations, earnings reports) linked to events. Documents are stored and their content is extracted and cached for AI use.
4. **Q&A Bank** — Curate a library of investor questions organized by topic and priority (low / medium / high / critical). Supports creating, editing, and searching questions.
5. **Personas** — Build and manage analyst personas. IR teams can create custom personas manually or extract them automatically from uploaded earnings call transcripts.
6. **Analytics** — View executive practice metrics: sessions completed, average scores, topic mastery heatmaps, and performance trends over time.
7. **Team** — Manage team members, invite new users, and assign roles.
8. **Settings** — Configure organization-wide settings.

**Key IR workflow — Persona extraction from a transcript:**
1. Upload an earnings call transcript (PDF or text).
2. The app's AI analyzes the Q&A section and identifies individual analysts.
3. Each analyst is profiled: aggressiveness, skepticism, follow-up persistence, industry depth, and positioning bias.
4. IR reviews the extracted personas, edits as needed, and saves selected ones to the organization's persona library.

#### Executive (Practice Suite)

Executives access the app at `/exec` and navigate across three sections via a top header bar:

1. **Home** — Shows the next upcoming event, a quick link to start a practice session, and a summary of recent progress.
2. **Practice** — The core experience. Executives select a persona (how aggressive/skeptical the analyst will be), optionally choose an event to ground the questions in real materials, and pick a session mode:
   - **Full session** — 10 questions
   - **Quick drill** — 5 questions
   - **Review mode** — Focuses on previously weak areas
3. **Progress** — Historical session list, overall performance scores, and topic mastery trends over time.

**Key executive workflow — A practice session:**
1. Select a persona and session mode.
2. The AI generates an opening question in that analyst's voice and style.
3. The executive answers — by typing or speaking aloud.
4. The AI scores the response across four dimensions and provides detailed feedback.
5. The AI asks the next question based on the conversation so far.
6. At the end of the session, a results summary with scores and improvement notes is shown.

**Voice-only mode** enables a fully hands-free experience: the AI speaks the question aloud (using a gender-matched voice), the executive responds verbally, and the app auto-submits after detecting a period of silence.

---

## UI Description

### Tech Stack

The UI is built with **React 18 + TypeScript**, **Vite** as the build tool, **React Router 6** for routing, and **TanStack React Query** for server-state management and caching.

Styling is handled by **Tailwind CSS** with **shadcn/ui** components (built on Radix UI primitives) and **Lucide React** icons.

### Layout

- **IR section**: Fixed left sidebar with icon + label navigation items. Content area fills the rest of the screen.
- **Executive section**: Top navigation header. Mobile-responsive with a collapsible menu.

### Core UI Components

| Component | Purpose |
|---|---|
| `PersonaCard` | Displays an analyst persona with trait badges (aggressiveness level, skepticism level, focus areas) |
| `QuestionCard` | Shows a Q&A bank question with topic and priority badges |
| `EventCard` | Shows an event with date, type, location, and a circular prep-status ring |
| `ProgressRing` | Animated circular indicator showing event preparation percentage |
| `TopicBadge` | Color-coded label for question/session topic |
| `PriorityBadge` | Color-coded label for question priority (low → critical) |
| `TranscriptAnalyzer` | Drag-and-drop PDF upload modal that triggers AI persona extraction |
| `DocumentViewer` | In-app PDF viewer for investor materials |
| `QuestionFormDialog` | Create/edit dialog for Q&A bank questions |
| `PersonaDetailDialog` | Full detail view for a persona including all traits and sample questions |
| `EmptyState` | Placeholder component for empty lists with call-to-action |

### Charts and Analytics

Analytics views use **Recharts** with:
- **Bar charts** — Session distribution, question frequency per topic
- **Pie charts** — Topic distribution across Q&A bank
- **Line charts** — Score and progress trends over time

### Forms

Forms are built with **React Hook Form** and validated with **Zod** schemas.

### Notifications

User-facing feedback (success, error, info) is delivered via **Sonner** toast notifications.

### Voice and Audio

- **Speech input**: Web Speech API (native browser API) transcribes executive responses in real time.
- **Audio playback**: Web Audio API plays back AI-generated analyst voice responses.
- **Silence detection**: Custom logic monitors audio levels and auto-submits after a silence threshold.

---

## Backend Description

### Infrastructure

The backend runs entirely on **Supabase**:

- **Database**: PostgreSQL (multi-tenant, one organization per account)
- **Authentication**: Supabase Auth (email/password). JWT sessions are managed client-side via the Supabase JS SDK.
- **File Storage**: Supabase Storage for uploaded PDFs and presentation files.
- **Serverless Functions**: Supabase Edge Functions (Deno runtime) for all AI integration and heavy processing.

### Database Schema

| Table | Purpose |
|---|---|
| `organizations` | Top-level tenant accounts |
| `profiles` | User profiles (name, avatar, organization link) |
| `user_roles` | Role assignments: `ir_admin`, `ir_member`, `executive`, `observer` |
| `events` | Investor events with status (`upcoming`, `in_progress`, `completed`) and `prep_status` % |
| `event_materials` | Files attached to events (stored in Supabase Storage) |
| `questions` | Q&A bank questions with topic and priority metadata |
| `question_talking_points` | Structured talking points associated with each question |
| `personas` | Analyst personas (preset library or custom) with traits stored as JSON |
| `practice_sessions` | Individual practice sessions with status, overall score, and duration |
| `session_responses` | Each Q&A exchange within a session: question, executive response, AI feedback, and sub-scores |
| `document_content` | Cached extracted text and AI summaries from uploaded PDFs |

### API Layer

The frontend communicates with Supabase via the **Supabase JS SDK**. React Query wraps all data fetching for caching, invalidation, and optimistic updates.

### Edge Functions (Serverless AI Endpoints)

Five edge functions handle all AI and processing tasks:

| Function | Trigger | Purpose |
|---|---|---|
| `practice-session` | Executive starts/continues a session | Generates persona-driven questions and evaluates executive responses |
| `analyze-transcript` | IR uploads a transcript | Extracts analyst personas from earnings call Q&A sections |
| `extract-document` | IR uploads a document | Extracts and summarizes PDF content; caches result in `document_content` |
| `text-to-speech` | AI question is generated | Converts question text to audio using RunPod Chatterbox; returns base64 WAV |
| `detect-gender` | Before TTS for a new persona | Infers analyst gender from name; selects appropriate voice |

All edge functions are CORS-enabled and return structured JSON.

---

## AI Prompts Collection

### 1. Analyst Persona Extraction (`analyze-transcript`)

**Model:** Google Gemini 3 Flash (via Lovable AI Gateway)

**System role:** "Analyst Decoder Protocol"

**Objective:** Parse the Q&A section of an earnings call transcript and produce a structured behavioral profile for each analyst who asked questions.

**Scoring dimensions extracted per analyst:**

- **Aggressiveness (1–10):** Count interruptions, pushback attempts, and confrontational language patterns.
- **Skepticism (1–10):** Frequency of data verification requests, challenges to management claims, and follow-up probing.
- **Follow-up Persistence (1–10):** Track how often the analyst re-raises a topic or presses further after receiving an answer.
- **Industry Depth:** Categorized as Tourist, Generalist, Specialist, or Insider based on vocabulary and question sophistication.
- **Positioning Bias:** Bearish, Bullish, or Neutral, inferred from question framing and concern emphasis.

**Output format (JSON per analyst):**
```json
{
  "name": "Analyst full name",
  "firm": "Investment firm",
  "aggressiveness": 7,
  "skepticism": 8,
  "persistence": 6,
  "industryDepth": "Specialist",
  "positioningBias": "Bearish",
  "focusAreas": ["margins", "guidance", "capital allocation"],
  "behavioralNotes": "Frequently challenges forward guidance; returns to margin questions if unsatisfied",
  "sampleQuestions": [
    "Your gross margin guidance implies a 200bps expansion — what specific levers give you confidence in that range?",
    "You mentioned supply chain normalization. Can you quantify the tailwind baked into that assumption?"
  ]
}
```

---

### 2. Practice Question Generation (`practice-session` — initial question)

**Model:** Claude (via Supabase Edge Function)

**Purpose:** Generate the first question of a mock interview session in the authentic voice of the selected analyst persona.

**Prompt structure:**

```
You are [Analyst Name] from [Firm]. You are conducting a mock investor Q&A with an executive.

PERSONA PROFILE:
- Aggressiveness: [1-10] — [narrative: e.g., "You are direct and push back firmly when answers are vague."]
- Skepticism: [1-10] — [narrative: e.g., "You frequently challenge guidance and demand data backing."]
- Focus areas: [e.g., margins, cash flow, competitive positioning]
- Style: [e.g., "hard-hitting and data-obsessed" vs "collaborative and constructive"]

SAMPLE QUESTIONS FROM THIS ANALYST (match this voice exactly):
- "[verbatim sample question 1]"
- "[verbatim sample question 2]"

CONTEXT (if event selected):
[AI-generated summary of uploaded event materials]

Generate a single, realistic opening question this analyst would ask. The question must sound like it came from the same person as the sample questions above. Do not introduce yourself. Ask only one question.
```

---

### 3. Executive Response Evaluation (`practice-session` — scoring)

**Model:** Claude (via Supabase Edge Function)

**Purpose:** Score the executive's response to the analyst's question across four dimensions.

**Scoring rubric:**

| Dimension | Description |
|---|---|
| **Directness (0–100)** | Did the executive answer the actual question asked, or did they deflect/pivot? |
| **Data Specificity (0–100)** | Were concrete numbers, metrics, or timeframes provided, or was the answer vague? |
| **Conciseness (0–100)** | Was the answer efficient and focused, or rambling and padded? |
| **Confidence (0–100)** | Did the executive sound authoritative and in command, or defensive and uncertain? |

**Persona-calibrated grading:**

- **High aggressiveness / high skepticism persona:** Tough grader. Rarely scores above 80. Weak answers score 30–50.
- **Balanced persona:** Fair grader. Strong answers score 75–85; average answers 55–70.
- **Low aggressiveness persona:** Supportive grader. Looks for positives while surfacing gaps. Minimum score ~65 for reasonable answers.

**Prompt structure:**

```
You are [Analyst Name], evaluating an executive's response to your question.

QUESTION ASKED:
"[analyst question]"

EXECUTIVE RESPONSE:
"[executive answer]"

PERSONA GRADING CALIBRATION:
You are a [tough/fair/supportive] grader based on your aggressiveness ([score]) and skepticism ([score]).
[Calibration narrative: e.g., "You rarely give scores above 80. Vague answers irritate you."]

Score the response on each dimension (0–100) and provide brief, specific feedback for each. Then provide an overall percentage score.

Return JSON:
{
  "directness": { "score": 72, "feedback": "Answered the question but avoided the specific margin target." },
  "dataSpecificity": { "score": 55, "feedback": "No concrete numbers were cited despite the question requesting specific guidance." },
  "conciseness": { "score": 80, "feedback": "Response was appropriately focused." },
  "confidence": { "score": 68, "feedback": "Hedging language weakened the delivery." },
  "overall": 69,
  "summary": "You addressed the direction but lacked the data precision I look for. Come back with numbers next time."
}
```

---

### 4. Follow-up Question Generation (`practice-session` — subsequent questions)

**Model:** Claude (via Supabase Edge Function)

**Purpose:** Generate the next analyst question based on the full conversation so far, either pressing on a weak answer or moving to a new topic.

**Prompt structure:**

```
You are [Analyst Name] from [Firm] continuing a live Q&A session.

CONVERSATION SO FAR:
[Full Q&A exchange history]

SCORING CONTEXT:
The executive's last response scored [overall]% overall. Directness: [score]. Data Specificity: [score].

PERSONA BEHAVIOR:
- If the last answer was weak (overall < 60): Press further on the same topic. Ask a sharper follow-up.
- If the last answer was strong (overall >= 75): Move to a new topic from your focus areas.
- If the last answer was average (60–74): You may probe once more or shift topic at your discretion.

Focus areas: [e.g., margins, guidance, competitive positioning]

Generate exactly one follow-up question. Match your established voice and style. Do not comment on the previous answer — just ask the next question.
```

---

### 5. PDF Document Summarization (`extract-document`)

**Model:** Google Gemini 3 Flash (via Lovable AI Gateway)

**Purpose:** Convert raw PDF text into a structured, information-dense summary that the practice-session function uses to ground questions in actual investor materials.

**Prompt:**

```
You are a senior financial analyst. Summarize the following investor document into a comprehensive briefing. Include:

1. KEY FINANCIAL METRICS
   - Revenue (reported vs. expectations, YoY growth)
   - Gross margin and operating margin
   - EPS (GAAP and non-GAAP)
   - Free cash flow
   - Segment-level results if available

2. FORWARD GUIDANCE
   - Revenue range and growth assumptions
   - Margin targets and commitments
   - Key guidance assumptions stated by management

3. STRATEGIC INITIATIVES
   - New products or services announced
   - M&A activity or partnerships
   - R&D investments or platform changes

4. RISK FACTORS
   - Supply chain or operational risks
   - Competitive threats mentioned
   - Regulatory or macro risks cited

5. MANAGEMENT COMMENTARY
   - Overall tone (optimistic / cautious / defensive)
   - Topics management appeared to avoid or deflect
   - Notable direct quotes

Be concise but comprehensive. Prioritize information an institutional analyst would care about.

DOCUMENT TEXT:
[extracted PDF text — up to 50 pages]
```

---

### 6. Gender Detection for Voice Synthesis (`detect-gender`)

**Model:** Google Gemini 3 Flash (via Lovable AI Gateway)

**Purpose:** Infer the gender of an analyst from their name to select the appropriate text-to-speech voice.

**Prompt:**

```
Given the name "[analyst name]", determine the most likely gender. Reply with only one word: "male" or "female".
```

**Output:** Used to select voice ID — `"dylan"` for male, `"lucy"` for female — passed to the RunPod Chatterbox TTS API.

---

### 7. Text-to-Speech Synthesis (`text-to-speech`)

**Provider:** RunPod Chatterbox Turbo (async job API)

**Input parameters:**

```json
{
  "input": {
    "text": "[analyst question text]",
    "voice": "dylan",
    "audio_prompt_path": "https://storage.googleapis.com/.../voice_sample.wav",
    "exaggeration": 0.5,
    "cfg_weight": 0.5,
    "temperature": 0.8
  }
}
```

**Output:** Base64-encoded WAV audio file, played back in the browser via the Web Audio API.

**Polling behavior:** The edge function polls the RunPod job status endpoint at intervals for up to 120 seconds to handle cold-start delays on the inference server.
