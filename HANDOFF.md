# Branch handoff

The product lives at `/`. The client coordinates seven decisions, alternate flashes and a timeline. `/realm-lab` exercises the Three.js renderer. `/l/[id]` reads an immutable snapshot without generation.

- `app/api/journey/route.ts` validates requests and streams Mastra structured output as NDJSON. `app/director.ts` starts detailed staging when the first world arrives. Each decision locks the visible stage.
- `lib/journey.ts` handles stats and history. `lib/stage.ts` normalizes scene changes and resolves placements. `app/realm/staging.ts` projects labels and animates changes.
- `lib/library.ts` validates snapshots on both sides of the Convex boundary. `convex/journeys.ts` scopes private reads and writes, publishes shares and atomically meters generation. Generic function references and schema-derived builder types keep codegen optional.
- `lib/server.ts` forwards WorkOS access tokens or scopes guests by cookie. Guest saves are local only. Hosted metering requires a shared server secret. With no Convex URL, generation uses process-local limits.
- `lib/partners.ts` handles opt-in search and memory. The example environment file and README cover setup. No legacy save migration or public link revocation is implemented.

Run `npm run local` for development. Check with `npm run check`, `npm test` and `npm run build`. Live Gemini checks spend provider quota.
