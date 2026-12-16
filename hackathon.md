# Hackathon log

- **Project:** Branch
- **Event:** Build Break
- **What it does:** Plays out seven years of a fictional life in 3D and lets people revisit both chosen and untaken paths.
- **Live app:** not deployed
- **Repo:** https://github.com/fr-anz/branch-build-break-week-1
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** none
- **Partner stack:** convex, workos, firecrawl, mastra, supermemory, sentry
- **Convex features:** schema, tables, indexes, queries, mutations
- **Auth:** WorkOS (optional)
- **AI models:** Google Gemini (selected by GEMINI_MODEL)
- **Started:** 2026-12-15T15:53:31Z
- **Last updated:** 2026-12-16T02:56:07Z

## Partner evidence

- **Convex:** optional private autosaves, public read-only snapshots and atomic daily limits (`convex/schema.ts`, `convex/journeys.ts`, `app/api/library/route.ts`)
- **WorkOS:** optional AuthKit sign-in and identity for cross-device saves (`app/account.tsx`, `proxy.ts`, `lib/server.ts`, `convex/auth.config.ts`)
- **Firecrawl:** optional premise search with consent and opening sources on the timeline (`lib/partners.ts`, `app/api/journey/route.ts`, `app/archive.tsx`)
- **Mastra:** streams structured Gemini story and staging responses (`app/api/journey/route.ts`, `app/director.ts`)
- **Supermemory:** optional signed-in choice summaries and recall across lives (`app/archive.tsx`, `app/api/library/route.ts`, `lib/partners.ts`)
- **Sentry:** optional filtered browser and API error reports (`instrumentation-client.ts`, `instrumentation.ts`, `lib/server.ts`)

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

### 2026-12-15 - 7ba480d
Introduced the seven-year Gemini journey, Three.js Realm, alternate flashes
and timeline tree (`lib/journey.ts`, `app/realm/index.tsx`, `app/timeline.tsx`).

### 2026-12-16 - working tree
Retired the older games. Added staged scenes, persistent keepsakes, location changes and CC0 furniture
(`lib/stage.ts`, `app/realm/staging.ts`, `public/realm/ASSETS.md`).
Verified two seven-year Gemini runs, local Convex autosave, guest isolation, resume and read-only replay
(`convex/journeys.ts`, `app/journey.tsx`, `app/l/[id]/page.tsx`).
Wired optional sign-in, search, memory and error reporting. Search and memory tests use offline doubles.
