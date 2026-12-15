# Hackathon log

- **Project:** Branch
- **Event:** Build Break
- **What it does:** Turns a prompt into a playable life with 3D settings, branching decisions and alternate outcomes.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** none
- **Partner stack:** convex, workos, firecrawl, mastra, supermemory, sentry
- **Convex features:** schema, index, queries, mutations, internal mutation
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-15T15:53:31Z
- **Last updated:** 2026-12-15T16:49:31Z

## Partner evidence

- **Convex:** locally verified private map snapshots, plus a separate public example subscription (`convex/simulations.ts`, `convex/examples.ts`, `app/api/library/route.ts`).
- **WorkOS:** optional AuthKit sign-in and authenticated map access (`proxy.ts`, `app/account.tsx`, `convex/auth.config.ts`).
- **Firecrawl:** opt-in external search during development for scenario context (`app/api/generate/route.ts`).
- **Mastra:** development-only structured timeline generation with a configurable Gemini model (`app/api/generate/route.ts`).
- **Supermemory:** optional work-style preference storage and recall (`app/account.tsx`).
- **Sentry:** optional browser error reporting (`instrumentation-client.ts`).

## Log

### 2026-12-15
Built a local three-path runway explorer with editable assumptions and path tradeoffs.
Added opt-in provider integrations; no hosted services have been tested or deployed.
Dates reflect the initial uncommitted worktree rather than commit history.

### 2026-12-15 - working tree
Added editable monthly gains and losses for each path and highlighted the first
month with a funding gap. Fixed canvas resizing and touch scrolling
(`app/explorer.tsx`, `app/style.css`). Verified the demo in headless Chromium
and added balance tests (`lib/scenario.ts`, `tests/scenario.test.mjs`).

### 2026-12-15 - working tree
Built the six-month student demo, manual scenarios, custom events, rewind and
comparison. Verified the PHP 90,000 salary difference and replay in Chromium
(`lib/simulation.ts`, `app/player.tsx`). Added read-only links and tested local
Convex saves, restore, deletion and guest isolation (`scripts/check-local.mjs`).
External services remain unverified. No public deployment.

### 2026-12-15 - working tree
Added four playable local stories and procedural 3D environments. The timeline
lets players enter a past world or try an opening choice without saving the
other previews (`app/world/scene.tsx`, `lib/simulation.ts`). Tested the fork on
desktop and mobile Chromium and checked list navigation with WebGL disabled.

### 2026-12-15 - working tree
Built prompt-first life stories with recurring people, a journal, custom actions
and previews of unchosen outcomes (`lib/life.ts`, `app/lives.tsx`). Added a 3D
basketball court and optional sound. Checked both snapshot formats against
local Convex and tested mobile branching and legacy links. Live AI is unverified.
