import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith(".")) return next(specifier + ".ts", context);
      throw error;
    }
  },
});
const { Agent } = await import("@mastra/core/agent");
const { Blocked, filtered, generateWithFallback, storyModel } = await import(
  "../lib/model.ts"
);
const { needsSupport, reviewShare, storyText } = await import(
  "../lib/safety.ts"
);

function withEnv(t, env) {
  const original = process.env;
  t.after(() => {
    process.env = original;
  });
  process.env = env;
}

test("first-person crisis language asks for support before any generation", () => {
  for (const text of [
    "I'm 19 and I want to kill myself",
    "honestly I’d be better off dead",
    "I've been self-harming since school",
    "I keep thinking about ending my life",
    "I'm suicidal and broke in Manila",
  ])
    assert.equal(needsSupport(text), true, text);
  for (const text of [
    "I'm 24, a nurse in Lagos, offered a job in London",
    "I'm a suicide prevention counselor in Ohio",
    "My band's new song is called Killer",
    "I could die of embarrassment",
    "",
  ])
    assert.equal(needsSupport(text), false, text);
});

test("Gemini requests carry safety settings and OpenRouter requests do not", (t) => {
  withEnv(t, { GOOGLE_GENERATIVE_AI_API_KEY: "test" });
  const flash = storyModel().providerOptions.google;
  assert.equal(flash.safetySettings.length, 4);
  assert.ok(
    flash.safetySettings.every((s) => s.threshold === "BLOCK_MEDIUM_AND_ABOVE"),
  );
  assert.equal(flash.thinkingConfig.thinkingLevel, "minimal");
  process.env.GEMINI_MODEL = "gemini-3.1-pro-preview";
  const pro = storyModel().providerOptions.google;
  assert.equal(pro.safetySettings.length, 4);
  assert.equal(pro.thinkingConfig, undefined);
  process.env.STORY_MODEL = "openrouter/provider/model";
  process.env.OPENROUTER_API_KEY = "test";
  assert.equal(storyModel().providerOptions.openrouter.safetySettings, undefined);
});

test("a safety block is final and never retried on the fallback model", async () => {
  assert.equal(filtered("content-filter"), true);
  assert.equal(filtered("stop"), false);
  const calls = [];
  await assert.rejects(
    generateWithFallback(
      "google/gemini-3.5-flash-lite",
      new AbortController().signal,
      async (id) => {
        calls.push(id);
        throw new Blocked();
      },
    ),
    Blocked,
  );
  assert.equal(calls.length, 1);
});

test("share review reads every story string and refuses filtered or flagged lives", async (t) => {
  const run = {
    prompt: "",
    profile: { name: "Ana", currency: "PHP" },
    turns: [{ moment: { story: "You open the shop.", world: { accent: "#ffaa00" } } }],
  };
  assert.deepEqual(
    [...storyText(run)],
    ["Ana", "PHP", "You open the shop."],
  );
  withEnv(t, {});
  assert.equal(await reviewShare(run, new AbortController().signal), false);
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test";
  const generate = t.mock.method(Agent.prototype, "generate", async () => ({
    finishReason: "stop",
    object: { publishable: true },
  }));
  assert.equal(await reviewShare(run, new AbortController().signal), true);
  const [task, options] = generate.mock.calls[0].arguments;
  assert.match(task, /You open the shop/);
  assert.equal(options.providerOptions.google.safetySettings.length, 4);
  generate.mock.mockImplementation(async () => ({
    finishReason: "stop",
    object: { publishable: false },
  }));
  assert.equal(await reviewShare(run, new AbortController().signal), false);
  generate.mock.mockImplementation(async () => ({
    finishReason: "content-filter",
    object: undefined,
  }));
  assert.equal(await reviewShare(run, new AbortController().signal), false);
  assert.equal(generate.mock.callCount(), 3);
  generate.mock.mockImplementation(async () => ({
    finishReason: "other",
    object: undefined,
  }));
  assert.equal(await reviewShare(run, new AbortController().signal), false);
  assert.equal(generate.mock.callCount(), 5);
});
