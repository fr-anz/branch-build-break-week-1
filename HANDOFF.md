# Branch | Product and engineering handoff

Updated 2026-12-16. Project root: `/home/franz/Projects/Branch`.

**Build Level 2 now. Design it so Level 3 can reuse the same simulation.**
Keep the app usable for $0, including when no AI provider is available.

## What the player does

Describe a situation. Branch offers three possible courses of action. Pick
one, play forward until something changes, and decide what to do next.
Rewind to any decision and try another answer without losing the first
timeline. Compare the two futures to see which choice made a difference.

The key moment is when the player asks **"What if I'd chosen differently?"**
and can try it immediately. The three initial choices are the beginning of
the experience, not the final answer. These are hypothetical scenarios,
not predictions or advice.

## Three levels, one product

| Level | Experience | Status |
| --- | --- | --- |
| 1. Decision explorer | Compare three paths, adjust assumptions and see outcomes change. | Existing career/runway scaffold. Keep it as a working example. |
| 2. Playable simulation | Advance through events, make choices, carry consequences forward, rewind, fork and compare. The same interface works across scenarios. | **Current build target. Not implemented yet.** |
| 3. Scenario-specific interface | The same player and history support different interactive controls for each situation. | Future extension. Leave room for it, but do not build a UI generator now. |

Level 2 already includes interactive decisions. Level 3 changes **how the
player interacts**, not how timelines work. A coffee shop might get a budget
allocator and inventory controls. An athlete might get a training schedule
and stamina meter. Both submit choices to the same simulation engine.

## First playable demo

Start with a bundled, fictional scenario that needs no keys or network calls.
Use it to prove the entire loop before tying gameplay to an AI response.

> I'm a student in the Philippines with PHP 100,000 saved. Should I leave
> college to build my startup?

1. Offer three paths: build full-time, build while studying, or graduate
   first. Give each a concrete tradeoff and a playable next step.
2. Choose full-time. Advance through a month-one prototype and month-three
   customer traction. Show the date, what happened and how savings changed.
3. At the start of month five, introduce a PHP 45,000/month job offer.
   Let the player accept, decline or negotiate part-time work.
4. Accept and advance through month six. Rewind to the offer, decline it
   and advance again. Keep both timelines visible on the map.
5. Compare both at month six. Show the shared history, the decision that
   separated them, and the difference in savings and time for the startup.
   State the assumptions behind each result. Do not declare a winner.

**Acceptance check:** Before month five, both histories are identical.
Assuming two full salary payments and no other financial differences,
accepting adds PHP 90,000 by the end of month six. Returning to either
outcome restores it exactly, without generating anything again. No sample
values in the existing USD explorer should be silently relabeled as PHP.

After the scripted fork works, let players introduce an event in their own
words ("What if I lose my biggest client?"). Treat it as a new fork, not a
rewrite of the existing future.

## How to build Level 2

- **Input:** Accept a plain-language situation. Ask only for missing details
  that would change the options. Show assumptions the player can correct.
- **Player:** Use one consistent layout for the current date, event, changed
  metrics and available actions. Keep the timeline map available for jumping
  between decisions. On small screens, keep actions usable without panning.
- **History:** Store each step with a stable ID, parent ID, elapsed time,
  incoming choice, event, state snapshot and available choices. Keep the
  selected node separate from history. Rewind selects a node; a new answer
  creates a child. Replaying a known answer opens its existing child.
- **Consequences:** Apply validated changes to the parent state in application
  code. Calculate money and elapsed time deterministically. Preserve the
  difference between player inputs, sourced facts, invented events and
  computed results. Do not fabricate probabilities.
- **Persistence:** Start with local fixtures. Then persist owned simulations
  and nodes in Convex, separate from public examples. Make sharing explicitly
  read-only and opt-in. Do not send private scenarios to the examples table.
- **Level 3 extension point:** Have controls submit typed actions rather than
  directly editing balances or history. Later, optional validated component
  descriptors can select prebuilt React controls. Always support the default
  choice list. No model-generated executable code or arbitrary HTML.

## AI and the $0 constraint

**No coding-agent API key is needed.** The model supplies structured scenario
data; the application owns rendering, arithmetic, gameplay and history.
Do not depend on an OpenCode subscription or assume access to paid credits.

- Use the existing Mastra/Gemini integration as the starting point. Validate
  output with Zod. The current three-path schema is not a timeline schema.
  Keep a fixture provider and an AI provider behind the same data contract.
- Target one request for the three starting options and at most one per
  explicitly expanded, unseen step. Never generate every possible subtree.
  Rewind, comparison, navigation and local calculations require no AI calls.
- Keep the current state intact if generation fails or quota runs out.
  Offer the bundled demo separately. Do not replace a player's history.
- Keep research optional. If using Firecrawl, disclose that the question is
  sent externally and show sources for factual claims. Keep fictional events
  clearly labeled even when research is used.
- Production generation is currently disabled. Before enabling it, verify
  [Gemini terms](https://ai.google.dev/gemini-api/terms), regional eligibility,
  [quota](https://aistudio.google.com/rate-limit) and privacy requirements.
  Enforce identity and per-user/global limits server-side. Never enable paid
  overages or expose secrets to the browser.

## Existing project

Continue in the existing checkout. At this update `main` has no commits;
the project files are untracked. Preserve them. Local Convex files and
`.env.local` exist; that does not prove a provider is working. Do not copy
secrets into documentation or the public build log.

| Location | What exists |
| --- | --- |
| `app/page.tsx`, `app/explorer.tsx`, `app/style.css` | Next.js 16, React Flow and Motion. Three outcomes, adjustable savings, horizon, monthly gains/losses and funding gaps. Selecting a node highlights a tradeoff; it does not advance time. |
| `lib/scenario.ts`, `tests/scenario.test.mjs` | Zod schema, USD fixture, balance arithmetic and shortfall tests. A zero balance is not a shortfall. |
| `app/api/generate/route.ts` | Development-only Mastra/Gemini generation with optional Firecrawl search. No timeline expansion, displayed citations or quota enforcement yet. |
| `convex/schema.ts`, `convex/examples.ts` | Public example subscription and seed function, not saved player timelines. |
| `lib/auth.ts`, `proxy.ts`, `app/account.tsx`, `app/callback/route.ts` | Optional WorkOS sign-in and explicit Supermemory preference save. No preference recall. |
| `instrumentation-client.ts` | Optional Sentry browser monitoring. |

## Run and verify

Read `AGENTS.md` before framework changes and `README.md` for local services.
Use npm and the existing lockfile. Run `npm ci` only on a fresh checkout.

```sh
cd /home/franz/Projects/Branch
npm run dev -- --hostname 127.0.0.1 --port 3187
```

Check whether port 3187 is already serving Branch first. In a second terminal
run `npm test`, `npm run check` and `npm run build`.

The previous handoff recorded successful type and build checks and a headless
Chromium pass for the Level 1 explorer, including mobile sizing, selection,
edits and reset. No physical-device or hosted-provider verification is assumed.
Add tests for timeline isolation, month boundaries, replay without duplicate
calls and failed expansions. Verify the demo on desktop and mobile.

## Build Break

The original target is a working demo by Dec 19. [Week 1](https://buildbreak.sh/)
closes Dec 20, 2026 at 11:59 PM Pacific; the event ends Jan 15, 2027 at
5 PM Pacific. Recheck the rules before submitting. A project can return in
later weeks, so prioritize a complete playable fork over Level 3 widgets.

The live entry needs Convex plus at least one partner, a public GitHub repo,
a live URL and a build log. The offline fixture alone does not demonstrate
partner usage. Verify actual integrations and keep `hackathon.md` factual
using `.agents/skills/buildbreak/SKILL.md`. No deployment or submission is
part of this handoff.
