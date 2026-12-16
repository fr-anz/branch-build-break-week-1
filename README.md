# Branch

Describe a life, then play seven years of it. Each year opens on a 3D scene. Pick A, B or C, or write your own action. Glimpses of the other paths play before your outcome. At the end, select any node in the timeline to revisit that scene.

## Run locally

Use Node 26 and npm. Run `npm ci`, then put the two required settings in an untracked `.env.local`. Keep any existing Convex CLI settings. Never put private keys in public variables.

- `GOOGLE_GENERATIVE_AI_API_KEY` authenticates Gemini.
- `GEMINI_MODEL` is the model ID without the provider prefix. Choose a Gemini model that supports streamed structured output.
- Optionally, `STORY_MODEL` overrides it with `provider/model`, either `google/…` or `openrouter/…` (with `OPENROUTER_API_KEY`). `STORY_REASONING` sets OpenRouter reasoning effort (`minimal`, `low`, `medium`, `high`; default `low`). The model must return valid structured output for Branch's schemas.

Run `npm run dev` for Gemini alone and open [localhost](http://localhost:3000). Without Convex, the current life lives in the page and request counts reset on server restart. If a Convex URL is configured, its backend must be running.

For autosave and public replay, run `npm run local` and open [Branch](http://127.0.0.1:3187). On first setup choose local development in the Convex CLI. For an existing linked project, select local with `npx convex deployment select local` first. The CLI manages `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL`. Keep the same hostname so your guest cookie and callback match. Local data lives in `.convex`.

## Optional services

| Service | Setup and behavior |
| --- | --- |
| Convex | Stores private journeys and immutable opt-in shares. Local guests use a random HTTP-only cookie. Hosted saves require sign-in. For a hosted backend, set the same random server-only `BRANCH_METER_SECRET` in Next and Convex. Each Gemini request consumes one unit. Daily UTC limits are 160 per guest, 320 per signed-in user and 1,600 total. |
| WorkOS AuthKit | Set `WORKOS_CLIENT_ID`, `WORKOS_COOKIE_PASSWORD` and `NEXT_PUBLIC_WORKOS_REDIRECT_URI`. Register `http://127.0.0.1:3187/callback` for local use. Set the same client ID in Convex. Confidential clients also need `WORKOS_API_KEY`. Sign in during a life and continue it after returning. |
| Supermemory | With WorkOS and `SUPERMEMORY_API_KEY`, opt in at the end and confirm to send a short summary of your decisions. Later openings can use relevant memories as context and show a note. |
| Firecrawl | Set `FIRECRAWL_API_KEY`. After typing a premise, opt in to send it to search for prices, places or salaries. The timeline lists available sources. Story events are fictional. |
| Sentry | Set `NEXT_PUBLIC_SENTRY_DSN` to enable filtered browser and server error events. Replay pages suppress browser reports. |
| SubQ Snap | Set `SUBQ_API_KEY`. After each generated year, one Snap request (about 0.6 s, 2.5 s timeout) checks whether each outcome moves you somewhere new and which environment it ends in, adding or removing scene relocations. On later years it also decides which untaken paths would converge on the new moment. Story text, choices and untaken outcomes are sent to SubQ. If Snap is off or fails, Gemini's scene changes and merges are kept. |

Mastra streams the story and a separate stage description from Gemini. The lightweight scene stays playable when detailed staging fails. See [Realm assets](public/realm/ASSETS.md) for licensed models. The [Realm lab](http://127.0.0.1:3187/realm-lab) previews scenes without generation.

## Saving and sharing

Choose **Continue your last life** to reopen the latest saved run. Clearing cookies loses access to local guest saves. **Share this life** asks for confirmation before publishing a permanent read-only snapshot. Anyone with its link can see story details, names, decisions, outcomes and sources. The raw premise is omitted, but the story can repeat it. Snapshots are limited to 200,000 UTF-8 bytes. Local links require access to the same running app and backend.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run local` | Start Convex dev and Next together on port 3187 |
| `npm run backend` | Run Convex dev alone |
| `npm run dev` | Run Next alone |
| `npm run check` | Type-check Next and Convex sources |
| `npm test` | Run Node tests without API credentials |
| `npm run build` / `npm start` | Build with webpack and serve the production app |
