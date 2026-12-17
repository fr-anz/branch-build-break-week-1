// Run the real handler in-process, without cookies, external enrichment or storage.
import { mock } from "node:test";
import { registerHooks } from "node:module";

registerHooks({
  resolve(id, context, next) {
    if (id === "server-only")
      return next(id, {
        ...context,
        conditions: [...context.conditions, "react-server"],
      });
    try {
      return next(id, context);
    } catch (error) {
      if (id.startsWith(".")) return next(id + ".ts", context);
      throw error;
    }
  },
});
mock.module("../lib/server.ts", {
  exports: {
    identity: async () => ({}),
    consume: async () => true,
    report: () => {},
  },
});
mock.module("../lib/partners.ts", {
  exports: {
    enrich: async () => ({ facts: [], echoes: [] }),
  },
});
delete process.env.SUBQ_API_KEY;
const { POST } = await import("../app/api/journey/route.ts");
const { start, cleanProfile, cleanMoment, contextFor, current, YEARS } =
  await import("../lib/journey.ts");
const { stageBrief, sceneWorld } = await import("../app/director.ts");
const { cleanStage, identifyPlayer, remember } =
  await import("../lib/stage.ts");
const { addUsage } = await import("../lib/tokens.ts");
const prompt =
  "I'm Ana, 34, in São Paulo. I have BRL 3500 saved and want to teach piano without leaving my day job.";
const years = Number(process.argv[2] ?? YEARS);
if (!Number.isInteger(years) || years < 1 || years > YEARS)
  throw Error("Expected 1 to 7 years");
let totals;
const breakdown = {};
let completed = 0;
async function call(body, retry = true) {
  const origin = "http://localhost";
  const response = await POST(
    new Request(origin + "/api/journey", {
      method: "POST",
      headers: {
        origin,
        host: "localhost",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );
  if (!response.ok) throw Error("HTTP " + response.status);
  for (const line of (await response.text()).trim().split("\n")) {
    const event = JSON.parse(line);
    if (event.usage) {
      const record = event.usage;
      totals = addUsage(totals, record);
      const group = record.model + " " + record.kind;
      const prior = breakdown[group];
      breakdown[group] = {
        ...addUsage(prior, record),
        ms: (prior?.ms ?? 0) + record.ms,
      };
    }
    if (event.error === 502 && retry && body.kind !== "stage")
      return call(body, false);
    if (event.error) throw Error("Generation " + event.error);
    if (event.result) return event.result;
  }
  throw Error("No result");
}
try {
  const opening = await call({ kind: "open", prompt });
  const run = start(
    prompt,
    cleanProfile(opening.profile),
    cleanMoment(opening.moment),
  );
  for (let year = 1; year <= years; year++) {
    const { story, world } = run.turns.at(-1).moment;
    console.log(year, story);
    const brief = stageBrief(year, story, world, run.cast, run.profile, prompt);
    const draft = await call({ kind: "stage", brief });
    const stage = cleanStage(
      sceneWorld(world, year, story, prompt),
      identifyPlayer(draft, run.profile.name),
      run.cast,
      story,
      year === 1 ? prompt : "",
    );
    run.cast = remember(run.cast, stage);
    completed = year;
    if (year === years) break;
    const turn = await call({
      kind: "turn",
      context: contextFor(run, 0),
      action: 0,
    });
    run.turns.at(-1).pick = 0;
    run.turns.push({
      moment: cleanMoment(turn.next, run.turns),
      stats: current(run),
    });
  }
} finally {
  console.table(breakdown);
  console.log("Benchmark totals", { completed, ...totals });
}
