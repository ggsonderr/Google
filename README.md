# Before You Go

> *"Your calendar tells you when and where to go. Before You Go tells you what needs to happen before you get there."*

An intelligent prerequisite layer on top of your calendar powered by **React**, **React Flow**, and the **Gemini API** (`gemini-2.5-flash` with **Google Search grounding**).

## Key Features
- **Smart Event Triage & Recursive Discovery (up to 3 levels deep)**: Ignores routine events (like *Lunch with friends*) and researches official `.gov`, embassy, and university sources via Gemini + Google Search grounding to map the hidden prerequisite dependency graph.
- **Visual Dependency Graph**: Interactive React Flow DAG colour-coded by node type and status (`Blocked` = grey, `Ready to start` = deep blue, `In progress` = amber, `Completed` = green). Shared nodes (e.g., *Form DS-2019*, *Valid Singapore Passport*) appear once with multiple `"needs"` arrows.
- **Completion Tracking & Next Actions**: Completing any node automatically re-evaluates dependencies, turns newly unblocked nodes blue, and highlights them in the **Next actions** panel with a one-line explanation and official source link.
- **Event Linking**: Adding *US J-1 Visa Interview, US Embassy Singapore* automatically links it onto your existing *Georgia Tech Exchange* graph instead of creating a duplicate graph.
- **Just-in-Time "Tomorrow" Briefing**: Setting the **Demo clock** to the day before an appointment (e.g., `15 Nov 2026`) automatically surfaces a **Tomorrow** preparation card with Required / If applicable / Supporting checklists (uncompleted items highlighted in red) and official embassy security rules.
- **Physical Resource Conflict Detection**: Detects when two trips/events compete for the same physical passport (e.g., US Embassy passport retention after `16 Nov` vs flying to Vietnam on `7 Dec`) and recalculates live whenever the interview date is changed.
- **Server-Side API Key & Demo Cache**: `GEMINI_API_KEY` stays strictly on the Node/Express server (`.env`). Includes `localStorage` caching and a **Use cached results** toggle so live demos never fail.

## Setup & Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Add your Gemini API key** (server-side only):
   Copy `.env.example` to `.env` and set your key:
   ```env
   GEMINI_API_KEY=your_real_gemini_api_key
   ```

3. **Start the app** (runs both Express API server on `:3001` and Vite React frontend on `:5173`):
   ```bash
   npm run dev
   ```

4. Open `http://localhost:5173` in your browser.
