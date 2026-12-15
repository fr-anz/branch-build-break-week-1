# Branch

At `/`, describe a life and make one decision a year from 2027 through
2033. Gemini writes the story and Three.js renders each setting locally.
This flow requires a configured development server. The original six-month
game at `/classic` and the USD explorer at `/runway` still support local play.

## Start in this checkout

Use Node 24+ and npm. Run `npm ci` only on a fresh checkout.

```sh
npm run local
```

This starts the configured local Convex backend and Next.js on
http://127.0.0.1:3187. Keep the development server on loopback.
To run the frontend alone, use
`NEXT_PUBLIC_CONVEX_URL='' npm run dev -- --hostname 127.0.0.1 --port 3187`.
With that setting, Save uses browser storage and the USD example is bundled.

On a new machine without Convex configuration, start with the frontend alone
or run `CONVEX_AGENT_MODE=anonymous npm run local` in a fresh checkout.
The CLI downloads the free local binary and creates ignored local settings.
If the backend requests a WorkOS client ID before first startup, run
`npx convex env set WORKOS_CLIENT_ID disabled` in a second terminal on the
anonymous deployment. Seed the optional public USD example with
`npx convex run examples:seed`. Do not overwrite an existing WorkOS client ID.
`npm run backend` runs Convex separately and seeds the example.

## Play a life

Set `GOOGLE_GENERATIVE_AI_API_KEY` and `GEMINI_MODEL` in `.env.local`
before starting development. Enter a fictional premise and press Enter.
Choose with A, B or C, or type your own action. As the next year generates,
glimpses show the paths you passed up. Review the actual outcome and
changes in money, health, joy and your goal skill, then continue.

After seven decisions, select a node with a click or Enter to revisit its
setting. Dashed paths show alternatives. Purple links appear when Gemini
identifies a shared decision that another path would also have reached.
**Begin another life** clears the run. Refreshing also clears it.
The journey has no save, sharing or offline story mode. To preview the
renderer without spending credits, open `/realm-lab`.

## Classic mode

Open `/classic` for the original six-month game.


Open **New situation** and pick Campus, Studio, City or Earth to try a
bundled story. Typing a question also suggests a setting. Each local story
uses a fixed fictional calendar and illustrative pay and time assumptions.
Choose **Write my own** for custom opening options. When enabled, Gemini
can write the story and choose among the same four environments. Pinning
a world overrides the suggested environment.

- **World** shows a procedural miniature. Drag horizontally or use the
  rotate and zoom buttons. Expand it for a larger view.
- **Timeline** pulls back to show the fork. The opening preview in local
  games lets you try a choice before any history exists. Select a numbered
  step to return to its world. The selector works on crowded maps.
- **List** provides the same history without 3D and opens automatically
  when WebGL 2 is unavailable. The viewer respects reduced motion.

The campus changes over the semester. More time invested adds workstations
and notes in the studio. City windows reflect whether savings are negative.
The rotating globe shows fictional community activity markers, never live
reports. The viewer estimates cumulative time using four weeks per month.
Scene changes are reconstructed from saved choices, including on shared
links. Three.js, React Three Fiber and Drei render local geometry. Coastlines
use Natural Earth data packaged by world-atlas (see the license in
`public/world-atlas-license.txt`). No asset service or Blender is required.

## Play the fork

1. Choose **Build full-time**. Advance through January's prototype and
   March's pilot customers to the April 30 decision, before May's income.
2. Accept the job and advance to June 30. PHP 100,000 minus six months of
   PHP 12,000 expenses plus two PHP 45,000 payments leaves PHP 118,000.
3. Rewind to the offer. Decline and advance again. The new endpoint has
   PHP 28,000. Compare shows the shared path, the PHP 90,000 difference
   and the assumed startup schedules of 10 versus 45 hours per week.
4. Select any previous step on the map to restore it. **Introduce an event**
   records your description, one-time cash adjustment and weekly schedule
   on a new branch at the same date. At a decision, the change in weekly
   hours shifts the existing options, bounded to 0–168 hours.
5. **New situation** lets you write your own question. Select manual mode to set three choices.
   Monthly income is before the specified expenses. The manual player
   offers schedule adjustments each month. **Edit assumptions** starts a
   separate map so earlier results are reproducible.

These are fictional outcomes. The comparison uses weekly hours at each endpoint. The engine applies whole currency amounts, no taxes
or interest, and no probabilities. A map supports 100 steps and up to six
custom events on a path.

## Classic saving and privacy

- Drafts autosave in the browser profile, including on shared computers.
  They remain there across sign-out. **My maps** opens Classic drafts and snapshots.
  To delete the current draft, switch to another map first.
- With Convex enabled, **Save** writes an immutable copy of the simulation
  and all nodes to the private simulations table. The library shows the 20
  newest snapshots. Local guests use a random browser key. Clearing site
  data loses guest access. Hosted Convex requires an authenticated identity.
  Signed-in and local guest libraries are separate.
- **Share** packs the entire map into a compressed URL fragment. Anyone
  with that link can read the copy. It excludes library credentials, cannot
  change the original, and cannot be revoked. The contents are neither
  encrypted nor signed. Avoid sensitive information. Long links may be
  truncated by messaging apps. A localhost URL needs the app running locally.

## Optional services and credit use

Keep existing Convex settings in `.env.local`. Add only the variables you
need from `.env.example`, then restart. Classic defaults to free local play. Set a provider spending limit before
using paid credits. The app cannot check eligibility or guarantee pricing.

- **Mastra and Gemini** — set `GOOGLE_GENERATIVE_AI_API_KEY` and
  `GEMINI_MODEL` (model ID without `google/`). Verify the project's free
  quota and data-use terms first. The journey sends your prompt, profile,
  choices, consequences, cast and alternate outcomes to Gemini. A typical
  run uses seven requests, plus one if the final action is custom. A malformed
  response can trigger one retry. The journey caps requests at 80 per UTC
  day per development process. Classic has its own optional Gemini toggle and
  separate 12-request limit. Restarting resets in-memory counters. These
  limits do not enforce provider spending. Production generation is disabled.
- **Firecrawl** — `FIRECRAWL_API_KEY` exposes an optional research checkbox in Classic.
  It sends the opening question externally. The model receives search
  context. Links are background reading, never proof of fictional events.
- **WorkOS** — configure a public AuthKit client, register the exact
  callback http://127.0.0.1:3187/callback, and set `WORKOS_CLIENT_ID`,
  `WORKOS_COOKIE_PASSWORD` (32+ random characters) and
  `NEXT_PUBLIC_WORKOS_REDIRECT_URI`. Set the same client ID in Convex via
  `npx convex env set WORKOS_CLIENT_ID <client-id>` and restart.
- **Supermemory** — with WorkOS and `SUPERMEMORY_API_KEY`, signed-in
  players can explicitly save and recall a work style. The app does not
  send their map to this service.
- **Sentry** — `NEXT_PUBLIC_SENTRY_DSN` enables optional browser error
  reports outside shared map views.

## Verification and extension

Run `npm test`, `npm run check` and `npm run build`. While the local app
and anonymous Convex backend are running, `npm run check:local` writes
both snapshot versions, checks guest isolation and deletes its test copies.

`lib/life.ts` handles life histories and `lib/simulation.ts` handles classic
scenarios. Each defines validated scenes, typed actions, snapshots,
replay and comparison. Future controls can submit the same actions to
`play`. No generated interface code is executed. Server generation stays
local-development-only pending eligibility review, authenticated quotas
and privacy review. The app has no public deployment or submission.
