import "server-only";
import { chosen, type Run } from "./journey";
async function memory() {
  const { Supermemory } = await import("supermemory");
  return new Supermemory({
    apiKey: process.env.SUPERMEMORY_API_KEY,
    maxRetries: 0,
    timeoutInSeconds: 3,
  });
}
export async function rememberLife(user: string, run: Run) {
  const decisions = run.turns.map((t) => chosen(t)!.label).join(" → ");
  const content =
    "Fictional Branch choices, recurring priorities around " +
    run.profile.focus +
    ": " +
    decisions;
  await (
    await memory()
  ).add("branch_" + user, { content: content.slice(0, 780) });
}
async function recall(user?: string) {
  if (!user || !process.env.SUPERMEMORY_API_KEY) return [];
  const { results } = await (
    await memory()
  ).search("branch_" + user, {
    query:
      "Fictional Branch choices, recurring priorities, temperament and values",
    limit: 2,
  });
  return results.flatMap((r) =>
    r.memory || r.chunk ? [String(r.memory || r.chunk).slice(0, 500)] : [],
  );
}
async function search(prompt: string) {
  if (!process.env.FIRECRAWL_API_KEY) return [];
  const { default: Firecrawl } = await import("@mendable/firecrawl-js");
  const client = new Firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY });
  const { web } = await client.search(prompt + " local costs salaries places", {
    limit: 3,
  });
  return (web ?? []).slice(0, 3).flatMap((r) =>
    "url" in r &&
    r.url &&
    /^https?:\/\//.test(r.url) &&
    r.url.length <= 1000 &&
    URL.canParse(r.url)
      ? [
          {
            url: r.url,
            excerpt: [r.title, r.description].join(" ").slice(0, 420),
          },
        ]
      : [],
  );
}
export async function enrich(prompt: string, ground: boolean, user?: string) {
  const [echoes, facts] = await Promise.all([
    recall(user).catch(() => []),
    ground
      ? Promise.race([
          search(prompt).catch(() => []),
          new Promise<[]>((resolve) => {
            setTimeout(() => resolve([]), 4200).unref();
          }),
        ])
      : [],
  ]);
  return { echoes, facts };
}
