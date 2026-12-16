// Run against a local Branch server. Each premise uses two metered story requests.
// node scripts/eval-story.mjs http://127.0.0.1:3187 > /tmp/stories.jsonl
// node scripts/eval-story.mjs --summary /tmp/before.jsonl /tmp/after.jsonl
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
registerHooks({
  resolve(id, context, next) {
    try {
      return next(id, context);
    } catch (error) {
      if (id.startsWith(".")) return next(id + ".ts", context);
      throw error;
    }
  },
});
const { start, cleanProfile, cleanMoment, contextFor } =
  await import("../lib/journey.ts");

const premises = [
  "I'm a computer science student aged 20, what does my future hold?",
  "I'm 24 and repair fishing boats on a Cebu pier with my sisters Lia and Mina. We have PHP 18000 saved for our own workshop. I carry a brass compass.",
  "I'm 30, a night-shift nurse in Manchester, and my brother asks me to co-sign a loan for his bakery.",
  "I'm 9 in Kyoto and want to make a comic with my best friend Yui after school.",
  "I just retired at 68 in Montréal. I'd like to meet people and learn to dance.",
  "Our apartment in İzmir flooded this morning. My dad uses a wheelchair and we need somewhere accessible tonight.",
  "I'm a botanist on a small Mars colony. Our first tomato crop is ready and we need seeds for next season.",
  "I apprentice at a dragon sanctuary on a floating island. My dragon Pip is afraid of heights.",
  "I'm Ana, 34, in São Paulo. I have BRL 3500 saved and want to teach piano without leaving my day job.",
  "I'm 17 in Łódź. Our band just got invited to play our first festival during exams.",
];
// Compare hard facts independently of Snap's preference scores.
const expected = [
  { age: 20 },
  { age: 24, currency: "PHP", savings: 18000 },
  { age: 30, currency: "GBP" },
  { age: 9, currency: "JPY" },
  { age: 68, currency: "CAD" },
  { currency: "TRY" },
  {},
  {},
  { name: "Ana", age: 34, currency: "BRL", savings: 3500 },
  { age: 17, currency: "PLN" },
];
let cookie = "";
let nextRequest = 0;
async function generate(body) {
  // Pace the eval independently of the latency measurement.
  await delay(Math.max(0, nextRequest - Date.now()));
  nextRequest = Date.now() + 4200;
  const t = performance.now();
  const res = await fetch(origin + "/api/journey", {
    method: "POST",
    headers: { origin, cookie, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(50000),
  });
  cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
  if (!res.ok) throw Error("HTTP " + res.status);
  let buffer = "",
    first,
    result;
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
    const lines = (buffer + chunk).split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      const event = JSON.parse(line);
      if (event.error) throw Error("Generation " + event.error);
      if (event.partial?.story) first ??= Math.round(performance.now() - t);
      if (event.result) result = event.result;
    }
  }
  if (!result) throw Error("Incomplete stream");
  return {
    result,
    timing: { first, total: Math.round(performance.now() - t) },
  };
}

const rubric = {
  fidelity:
    "Does the opening honor the premise's facts, constraints and central goal?",
  grounded:
    "Is the opening free of contrived backstory, unrelated atmosphere and unlikely benefactors?",
  forks:
    "Are all three actions distinct, realistic options available to this particular person in this situation?",
  tone: "Does the tone match the premise, including the player's age and the urgency or openness of their question?",
  continuity:
    "Does the second story follow specifically from the chosen outcome while keeping prior facts intact?",
};
async function judge(state) {
  if (!process.env.SUBQ_API_KEY) return null;
  const questions = Object.fromEntries(
    Object.entries(rubric).map(([key, instructions]) => [
      key,
      { type: "noul", instructions, criteria: { true: "Yes", false: "No" } },
    ]),
  );
  const res = await fetch("https://api.subq.ai/v1/systemone", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.SUBQ_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "subq-snap-1.3", state, questions }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Error("Snap HTTP " + res.status);
  const { answers } = await res.json();
  return Object.fromEntries(
    Object.keys(rubric).map((k) => [k, answers?.[k]?.noul]),
  );
}

function summarize(file) {
  const rows = readFileSync(file, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const scores = rows.filter((row) =>
    Object.keys(rubric).every((k) => Number.isFinite(row.scores?.[k])),
  );
  const times = rows.flatMap((row) => row.ms);
  const median = (key) => {
    const values = times
      .map((t) => t[key])
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    const mid = Math.floor(values.length / 2);
    return values.length
      ? (values[mid] + values[values.length - 1 - mid]) / 2
      : null;
  };
  const misses = rows.flatMap(({ i, profile }) => {
    return Object.entries(expected[i])
      .filter(([key, value]) => profile[key] !== value)
      .map(([key]) => i + "." + key);
  });
  return {
    file,
    pairs: rows.length,
    judged: scores.length,
    misses: misses.join(", "),
    ...Object.fromEntries(
      Object.keys(rubric).map((k) => [
        k,
        scores.length
          ? Math.round(
              (1000 * scores.reduce((sum, row) => sum + row.scores[k], 0)) /
                scores.length,
            ) / 10
          : null,
      ]),
    ),
    firstMs: median("first"),
    totalMs: median("total"),
  };
}

if (process.argv[2] === "--summary") {
  console.table(process.argv.slice(3).map(summarize));
  process.exit(0);
}
// Retry scoring saved pairs without spending any more story requests.
if (process.argv[2] === "--judge") {
  for (const line of readFileSync(process.argv[3], "utf8").trim().split("\n")) {
    const { i, scores, ms, ...state } = JSON.parse(line);
    console.log(
      JSON.stringify({
        i,
        ...state,
        scores: scores ?? (await judge(state)),
        ms,
      }),
    );
  }
  process.exit(0);
}
const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3187").origin;
for (const [i, prompt] of premises.entries()) {
  if (process.argv[3] && !process.argv.slice(3).includes(String(i))) continue;
  try {
    const open = await generate({ kind: "open", prompt });
    const { profile, moment } = open.result;
    const run = start(prompt, cleanProfile(profile), cleanMoment(moment));
    const context = contextFor(run, 0);
    const turn = await generate({ kind: "turn", context, action: 0 });
    const state = {
      prompt,
      profile,
      setting: moment.world.setting,
      opening: moment.story,
      actions: context.history[0].options,
      chosen: context.history[0].chose,
      outcome: context.history[0].outcome,
      second: turn.result.next.story,
    };
    const scores = await judge(state).catch(() => null);
    console.log(
      JSON.stringify({ i, ...state, scores, ms: [open.timing, turn.timing] }),
    );
  } catch (error) {
    console.error(i, error.message);
    process.exitCode = 1;
  }
}
