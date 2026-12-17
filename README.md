![Branch — Seven years, one life. A golden trail forks through the hills below a city at dusk.](docs/branch.svg)

<p align="center">
  <a href="#play-a-life">How to play</a> &nbsp;&nbsp;&nbsp;
  <a href="#quick-start">Quick start</a> &nbsp;&nbsp;&nbsp;
  <a href="#save-and-share">Save and share</a> &nbsp;&nbsp;&nbsp;
  <a href="#configuration">Configuration</a> &nbsp;&nbsp;&nbsp;
  <a href="#development">Development</a>
</p>

**Branch is a 3D life simulator that lets you visit the choices you passed up.** Describe a starting point, make one decision each year, then trace your way back through seven years of consequences.

## Play a life

> I’m 21. I just inherited a farm outside Manila. I have ₱100,000, a year left at university, and an offer to sell the land.

Would you finish school, invest in the farm, or take the money? You can also write your own move. Try *“Lease half the land to my neighbor and use the rent for tuition.”*

1. **Choose a path.** Each year opens in a new 3D scene. Press <kbd>A</kbd>, <kbd>B</kbd> or <kbd>C</kbd>, click a choice, or type your own.
2. **Live with the outcome.** Catch a glimpse of the paths you passed up, then see how your decision changes your balance, health, joy and a skill tied to your goal.
3. **Explore the branches.** When you reach **Life complete**, pick a year to revisit its scene. Follow a branch or open **What if?** to compare an alternative with the decision you made that year. Your original story stays intact.

| On the timeline | What it means |
| --- | --- |
| Solid gold path | The years you played. Select a point to revisit that moment. |
| Dashed branch | A choice you passed up. Select it to see the outcome and stat differences. |
| Violet point | A different decision that leads back to a moment in your story. Select it to reveal the connection. |

## Quick start

You’ll need **Node.js 26**, **npm** and an **OpenAI or Gemini API key** to generate a story.

**1. Install the dependencies** from the repository root.

```sh
npm ci
```

**2. Add your keys** to an untracked `.env.local`. If the file already exists, keep its Convex settings.

```dotenv
OPENAI_API_KEY=your_openai_key
GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_key
```

**3. Start Branch** and open [localhost:3000](http://localhost:3000).

```sh
npm run dev
```

Without Convex, your life lasts until you leave or reload the page. If `NEXT_PUBLIC_CONVEX_URL` is set, its backend needs to be running.

> [!TIP]
> **No key yet?** Run `npm run dev` and open the [Realm lab](http://localhost:3000/realm-lab). You can cycle through 3D scenes and inspect props without generating a story.

## Save and share

For autosaves and read-only replays, start Convex and Next.js together.

```sh
npm run local
```

Choose local development in the Convex CLI on first setup. If the project is already linked, run `npx convex deployment select local` before starting. The CLI manages `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL` and stores local data in `.convex`.

Open [127.0.0.1:3187](http://127.0.0.1:3187) and keep using that hostname so your guest cookie and sign-in callback match.

| Action | What happens |
| --- | --- |
| **Continue your last life** | Reopens your latest saved run. Local guest saves use an HTTP-only cookie. Clearing it removes your access. Hosted saves require sign-in. |
| **Share this life** | After confirmation, creates a permanent, read-only snapshot. Local links require access to the same running app and backend. |
| **Memory** | With WorkOS and Supermemory configured, you can confirm a short summary of your decisions for use in future lives. |

> [!IMPORTANT]
> Anyone with a public link can read the story, names, choices, outcomes and sources. Branch leaves out your raw prompt, but the story can repeat details from it. Review the story before sharing. Snapshots are limited to 200,000 UTF-8 bytes.

## Configuration

With both keys configured, stories and scenes use `openai/gpt-5.6-luna` with reasoning disabled. If Luna fails or stalls for 20 seconds, Branch tries Gemini 3.5 Flash-Lite once within the original deadline. A story can switch only before the first draft. A scene can replace a partial preview. Cancellation and safety blocks stop the request. Public share reviews use the same model settings.

With only a Google key, Branch uses Gemini 3.5 Flash-Lite with 3.1 Flash-Lite as backup. With only an OpenAI key, it uses Luna alone. Omit unused keys. Keep keys server-side and out of `NEXT_PUBLIC_*` variables.

Failover responds to API errors, including rejected quota requests. It does not track complimentary balances or prevent paid usage.

<details>
<summary><strong>Use a different Gemini, OpenAI or OpenRouter model</strong></summary>

Choose a model that supports streamed structured output and can return valid data for the [story](lib/journey.ts) and [scene](lib/stage.ts) schemas.

| Variable | Behavior |
| --- | --- |
| `GEMINI_MODEL` | Google fallback model, or primary when OpenAI is unconfigured. Omit the provider prefix. Uses `GOOGLE_GENERATIVE_AI_API_KEY`. |
| `STORY_MODEL` | Overrides automatic primary selection. Use `google/<model>`, `openai/<model>` or `openrouter/<model>`. |
| `OPENAI_API_KEY` | Required for direct OpenAI calls such as `openai/gpt-5.4-mini`. |
| `OPENROUTER_API_KEY` | Required when using OpenRouter. |
| `STORY_REASONING` | Luna defaults to `none`. Other OpenAI and OpenRouter models default to `low`. Supports `minimal`, `low`, `medium` or `high` where available. OpenAI also accepts `none` and maps `minimal` to `none`. |

</details>

### Token tracking and benchmarks

Filter the browser console for `Branch tokens` to see each model attempt and running totals for the current play session. Starting or resuming a life resets the session. Server logs contain individual records without story text. Totals use the provider's count, including any reported cache or reasoning usage already in that count. Missing totals increment `unknown`. Disconnected streams can lose usage events. These counts exclude partner services and do not indicate billing or remaining quota.

Run the same fictional piano teacher scenario with each model using Node 26. Each command makes live API calls that can incur charges. The benchmark runs the journey handler without storage, partner services or app request limits. It picks the first option each year and generates scenes sequentially. Pass a number from 1 to 7 after the filename to shorten the run.

```sh
STORY_MODEL=google/gemini-3.5-flash-lite node --env-file=.env.local --experimental-test-module-mocks scripts/benchmark.mjs
STORY_MODEL=openai/gpt-5.6-luna node --env-file=.env.local --experimental-test-module-mocks scripts/benchmark.mjs
STORY_MODEL=openai/gpt-5.4-nano node --env-file=.env.local --experimental-test-module-mocks scripts/benchmark.mjs
```

<details>
<summary><strong>Hosted saves, sign-in and request limits</strong></summary>

**Convex.** Set the same random, server-only `BRANCH_METER_SECRET` in Next.js and Convex for a hosted backend.

**WorkOS AuthKit.** Set `WORKOS_CLIENT_ID`, `WORKOS_COOKIE_PASSWORD` and `NEXT_PUBLIC_WORKOS_REDIRECT_URI`. Use the same client ID in Convex. Register `http://127.0.0.1:3187/callback` for local use. Confidential clients also need `WORKOS_API_KEY`. You can sign in during a life and continue when you return.

**Usage.** Branch limits each life to seven turns to manage shared API usage. A turn can involve several generation requests. Branch also tracks its own daily request limits in UTC.

| Guest | Signed-in player | All players combined |
| --- | --- | --- |
| 160 requests | 320 requests | 1,600 requests |

Without Convex, request counts live in server memory and reset on restart.

</details>

<details>
<summary><strong>Optional search, memory, scene checks and error reports</strong></summary>

| Service | Setting | What it does |
| --- | --- | --- |
| Firecrawl | `FIRECRAWL_API_KEY` | With your permission, searches for context such as prices, places or salaries using your premise. **Sources** lists the pages used for the opening. Story events are fictional. |
| Supermemory | `SUPERMEMORY_API_KEY` | With WorkOS sign-in and your confirmation, stores a short choice summary. Later openings can recall relevant memories and show a note. |
| SubQ Snap | `SUBQ_API_KEY` | Receives story text, choices and untaken outcomes to check scene changes and identify paths that converge. If disabled or unavailable, Branch keeps the story model’s decisions. The timeout is 2.5 seconds. |
| Sentry | `NEXT_PUBLIC_SENTRY_DSN` | Enables filtered browser and server error reports. Replay pages suppress browser reports. |

</details>

## Development

Mastra streams the story and a separate scene description. The Three.js renderer builds a lightweight scene first, so you can keep playing if detailed staging fails.

| Explore the code | Start here |
| --- | --- |
| Story generation and model selection | [Journey API](app/api/journey/route.ts) and [model settings](lib/model.ts) |
| Choices, stats and scene changes | [Journey rules](lib/journey.ts) and [stage logic](lib/stage.ts) |
| 3D environments and characters | [Realm renderer](app/realm/index.tsx), [staging](app/realm/staging.ts) and [asset credits](public/realm/ASSETS.md) |
| Alternate outcomes and replays | [Timeline](app/timeline.tsx), [branch map](app/branch-map.tsx) and [archive](app/archive.tsx) |

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js on port 3000 |
| `npm run local` | Start local Convex and Next.js on port 3187 |
| `npm run backend` | Start Convex alone |
| `npm run check` | Type-check the app and Convex functions |
| `npm test` | Run the Node test suite without API credentials |
| `npm run build` | Build the production app with webpack |
| `npm start` | Serve the production build |
