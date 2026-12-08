# Acadence AI — Academic Decision Intelligence Platform

**Tagline:** *Your syllabus. Your strategy. Your success.*

Built for **PromptWars x ABC NMIET 2026** — a complete, client-side, deterministic Academic Decision Intelligence web application that helps undergraduate, engineering, and diploma students turn syllabus data into adaptive, explainable study strategies.

---

## 1. Problem Statement

College and engineering students rarely fail because they lack access to study materials—they struggle because of poor academic decision-making under tight examination schedules:

- Underestimating how much high-weightage syllabus remains before exams.
- Spending disproportionate time on easy or already-familiar subjects.
- Neglecting high-difficulty, high-weightage topics until the final week.
- Falling behind after missed study targets without knowing how to rebalance the rest of the week.
- Failing to revise preparation strategies after receiving poor mock-test scores.

Ordinary to-do lists and static timetables break the moment a single study block is missed or a mock exam exposes weak areas.

---

## 2. Proposed Solution

**Acadence AI** acts as an explainable **academic decision-support platform** rather than a passive calendar or generic chatbot. Every study block, risk warning, and priority rank is computed deterministically from the student's actual syllabus progress, examination dates, topic weightages, difficulty ratings, session history, and mock-test performance—and adapts automatically whenever circumstances change.

---

## 3. Key Features

- **Personalized Academic Dashboard**: Live KPIs (overall syllabus completion, remaining topics and workload hours, logged study hours, active streak, at-risk subjects, upcoming examinations, estimated academic readiness index, and actionable today's sessions).
- **Subject & Syllabus Management**: Full CRUD for subjects, units, and topics with exam dates, credits/importance, weightages (1–10), difficulty (1–5), estimated vs. completed hours, preparation states (*Not Started*, *Learning*, *Needs Revision*, *Completed*), search, filtering, and destructive-action confirmations.
- **Intelligent Study Planning Engine**: Constraint-aware schedule generator distributing study blocks across non-overlapping time slots while respecting daily study caps, exam dates, completed topics, and anti-repetition rules—explaining *why* every topic was scheduled.
- **Adaptive Rescheduling Engine (Signature Feature)**:
  - *Missed Session Recovery*: Marks a session missed, increments topic missed penalty, recalculates priorities and remaining daily budget, generates an updated schedule, and displays a transparent before-vs-after Adaptation Diff report.
  - *Mock-Test Feedback Adaptation*: Records mock scores, boosts priority on flagged weak topics (reopening completed weak topics for revision when scores fall below 60%), inserts **Mock Recovery** sessions, and updates estimated readiness.
- **Academic Risk Engine**: Continuously detects six academic hazards (imminent exam with low completion, pre-exam study time deficit, unfinished high-weightage backlog, repeated missed sessions, low mock scores, and neglected subjects) across **Low / Moderate / High / Critical** tiers with structured 4-part diagnostics (Problem, Detection Evidence, Affected Subjects/Topics, Recommended Action).
- **Interactive Study Session Execution**: Built-in live stopwatch timer, actual study time logging, preparation state progression, session notes, streaks, and complete session history.
- **Performance Analytics (Chart.js)**: Six reactive interactive charts (Subject-Wise Completion, Daily Study Hours vs. Target, Session Outcome Breakdown, Mock-Test Trend, Subject Readiness Estimates, and Academic Risk Distribution).
- **What-If Academic Simulator**: Sandbox scenario simulator testing four disruptions/adjustments (*Miss Study Days*, *Exam Moved Closer*, *Low Mock Score*, *Change Daily Study Hours*) with side-by-side plan comparisons, priority shifts, readiness deltas, and explicit confirmation before applying changes to live data.
- **Zero-Backend Persistence**: Complete browser `localStorage` persistence with JSON export/import and one-click reset to a realistic Semester 6 Computer Engineering sample profile.

---

## 4. Technology Stack

- **Frontend Framework**: React 19 + TypeScript + Vite 8 (static SPA output in `dist/`)
- **Styling**: Tailwind CSS v4 (`Plus Jakarta Sans`, `Public Sans`, `JetBrains Mono`)
- **Analytics Charts**: Chart.js 4
- **Icons**: Lucide React
- **Persistence**: Browser `localStorage` (zero backend server or API key required)
- **Automated Testing**: `tsx` + Node `node:assert/strict`

---

## 5. Architecture

Acadence AI separates pure algorithmic decision engines from UI presentation:

```text
├── index.html                        # Entry HTML & typography
├── public/assets/logo.svg            # Brand vector mark
├── src/
│   ├── types/academic.ts             # Core domain & engine TypeScript contracts
│   ├── utils/dateUtils.ts            # Timezone-safe calendar & time-slot utilities
│   ├── data/
│   │   ├── sampleData.ts             # Realistic Semester 6 Engineering student dataset
│   │   └── storage.ts                # localStorage persistence & backup helpers
│   ├── engines/
│   │   ├── priorityEngine.ts         # Weighted multi-factor priority scoring
│   │   ├── schedulingEngine.ts       # Constraint-aware non-overlapping scheduler
│   │   ├── adaptiveEngine.ts         # Missed-session & mock-test adaptive replanning
│   │   ├── riskEngine.ts             # 6-rule academic risk detection engine
│   │   ├── simulationEngine.ts       # Side-effect-free What-If scenario simulator
│   │   └── analyticsEngine.ts        # Readiness estimation, streaks & chart series
│   ├── components/
│   │   ├── common/                   # Modal, ConfirmDialog, MockTestModal, Timer, Banners
│   │   ├── layout/                   # Persistent Navy Sidebar & TopBar
│   │   └── views/                    # 8 full workspace views (Overview -> Settings)
│   └── App.tsx                       # Root state container & persistence wiring
└── tests/engines.test.ts             # Automated algorithm verification suite
```

---

## 6. Algorithm and Decision-Making Logic

### A. Weighted Priority Scoring (`priorityEngine.ts`)

Each topic receives a deterministic score in $[0, 100]$ computed from four normalized factors (customizable in **Settings**, defaulting to 30 / 25 / 25 / 20):

$$\text{Priority} = 100 \times \left(0.30 \cdot U + 0.25 \cdot W + 0.25 \cdot P + 0.20 \cdot D\right)$$

- **Examination Urgency ($U \in [0.1, 1.0]$)**: Piecewise decay curve driven by days remaining until `subject.examDate`, tilted by `subject.importance`.
- **Topic Weightage ($W \in [0, 1]$)**: Blended normalized topic exam weightage (`weightage / 10`) and subject credit importance (`importance / 5`).
- **Preparation Weakness ($P \in [0, 1]$)**: Base state (`not_started = 1.0`, `learning = 0.68`, `needs_revision = 0.55`, `completed = 0.08`) dynamically elevated by `missedCount` penalties and recent low mock-test scores on the subject or specific weak topics.
- **Topic Difficulty ($D \in [0.2, 1.0]$)**: Normalized difficulty (`difficulty / 5`).

Completed topics without active mock-recovery flags are damped so unfinished topics always outrank them.

### B. Constraint-Aware Scheduling (`schedulingEngine.ts`)

Iterating day-by-day over the 7-day or 14-day planning horizon:
1. Recomputes topic priorities relative to each target date.
2. Filters out completed topics (unless flagged for mock recovery) and any topic whose `examDate <= currentDate`.
3. Enforces a strict per-day cap (`dailyStudyHours`, subtracting any hours already logged/missed today).
4. Enforces subject diversification and anti-repetition penalties so a single topic is not crammed back-to-back unless an exam is $\le 2$ days away.
5. Assigns strictly non-overlapping `HH:MM–HH:MM` slots separated by 15-minute recovery breaks and attaches a data-backed `reason` string to each session.

### C. Academic Readiness & Risk Estimates (`riskEngine.ts` & `analyticsEngine.ts`)

Subject readiness estimates combine weighted syllabus completion (50%), mock-test average (25%), pre-exam time-buffer ratio (15%), and session adherence (10%). Risk scores aggregate exam proximity hazards, time deficits, weak mock performance, missed sessions, and neglected subjects into `Low`, `Moderate`, `High`, and `Critical` tiers.

---

## 7. Installation and Execution Instructions

### Prerequisites
- Node.js 18+ and npm

### Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

### Run Automated Algorithm Tests
```bash
npm test
```

### Build Static Production Bundle
```bash
npm run build
```
The production static site is generated in `dist/`, ready to deploy directly to Netlify, Vercel, or GitHub Pages with no backend required.

---

## 8. Sample Demonstration Scenario

Acadence AI ships pre-loaded with **Neelambari Gaikwad (B.E. Computer Engineering, Semester 6)** across 5 subjects (`CS301` Data Structures & Algorithms, `CS302` Operating Systems, `CS303` DBMS, `CS304` Computer Networks, `MA305` Engineering Mathematics III) anchored dynamically to today's date:

1. Open **Overview** to inspect overall completion, remaining workload, and Estimated Academic Readiness.
2. Navigate to **Academic Risk** to inspect why **CS301 – Data Structures & Algorithms** (exam in 6 days, 48% recent mock, unfinished Dynamic Programming & Balanced Trees) is flagged at **Critical Risk**.
3. Open **Smart Study Planner** to review the constraint-aware schedule and the "Why selected" rationale on every block.
4. Click **Mark Missed** on today's first scheduled session and observe the **Adaptive Rescheduling Engine** banner detailing the priority jump and the newly created Catch-up Recovery slot.
5. Click **Log Mock Test** in the top bar, submit a low score (e.g., `38/100`) in **CS302 Operating Systems**, and observe updated topic priorities, **Mock Recovery** sessions, and revised readiness.
6. Open **What-If Simulator**, test **Miss Study Days (2 days)**, compare the original vs. simulated schedules and readiness delta, and confirm that live data remains untouched unless explicitly applied.

---

## 9. Assumptions and Limitations

- **Estimates, Not Predictions**: Academic readiness and risk indices are deterministic estimates computed strictly from user-entered syllabus progress, study logs, and mock scores; they do not predict actual university examination grades.
- **Browser-Local Storage**: Data is stored in the user's browser (`localStorage`). Clearing browser site data removes saved state unless exported via **Settings → Export JSON Backup**.
- **Self-Reported Inputs**: Schedule quality depends on realistic topic hour estimates and honest preparation status updates.

---

## 10. Deployment Link

- **Live Deployment**: Ready for static hosting via Netlify / Vercel / Cloud Run (`dist/` output from `npm run build`). Update this link with your final public URL before submission.
