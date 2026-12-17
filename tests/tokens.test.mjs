import test from "node:test";
import assert from "node:assert/strict";
import { addUsage, tokenRecord } from "../lib/tokens.ts";

test("count provider totals once across attempts and omit unrelated metadata", () => {
  const record = tokenRecord("google/test", "open", 100, {
    inputTokens: 100,
    cachedInputTokens: 80,
    outputTokens: 50,
    reasoningTokens: 20,
    totalTokens: 150,
    raw: { prompt: "private" },
  });
  assert.equal("raw" in record, false);
  assert.equal(record.reasoningTokens, 20);
  const first = addUsage(undefined, record);
  const second = addUsage(
    first,
    tokenRecord("google/fallback", "stage", 80, { totalTokens: 200 }),
  );
  assert.deepEqual(second, { calls: 2, tokens: 350, unknown: 0 });
  assert.deepEqual(addUsage(second, tokenRecord("openai/test", "turn", 90)), {
    calls: 3,
    tokens: 350,
    unknown: 1,
  });
});

test("stream counts failed attempts, scenes and retries within only their own life", async (t) => {
  const { registerHooks } = await import("node:module");
  const hooks = registerHooks({
    resolve(id, context, next) {
      return next(
        id.startsWith(".") && !id.match(/\.\w+$/) ? id + ".ts" : id,
        context,
      );
    },
  });
  t.after(() => hooks.deregister());
  const { stream } = await import("../app/director.ts");
  const log = t.mock.method(console, "info", () => {});
  const responses = [
    [{ usage: { totalTokens: 100 } }, { error: 502 }],
    [{ usage: { totalTokens: 150 } }, { result: { ok: true } }],
    [{ usage: { totalTokens: 60 } }, { result: { ok: true } }],
    [{ usage: { totalTokens: 10 } }, { result: { ok: true } }],
  ];
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(
        responses
          .shift()
          .map((e) => JSON.stringify(e) + "\n")
          .join(""),
      ),
  );
  const first = new AbortController().signal;
  const call = (signal, kind) => stream({ kind }, signal, () => {});
  await assert.rejects(call(first, "open"), (e) => e === 502);
  await call(first, "open");
  await call(first, "stage");
  await call(new AbortController().signal, "open");
  assert.deepEqual(
    log.mock.calls.map((c) => c.arguments[2].session.tokens),
    [100, 250, 310, 10],
  );
});
