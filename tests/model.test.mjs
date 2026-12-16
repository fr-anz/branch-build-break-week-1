import test from "node:test";
import assert from "node:assert/strict";
import { generateWithFallback, storyModel } from "../lib/model.ts";

test("Flash-Lite is the default and explicit models keep their own credentials", (t) => {
  const original = process.env;
  t.after(() => {
    process.env = original;
  });
  process.env = {};
  assert.equal(storyModel(), null);
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test";
  assert.equal(storyModel().id, "google/gemini-3.5-flash-lite");
  process.env.GEMINI_MODEL = "custom";
  assert.equal(storyModel().id, "google/custom");
  process.env.STORY_MODEL = "openrouter/provider/model";
  assert.equal(storyModel(), null);
  process.env.OPENROUTER_API_KEY = "test";
  assert.equal(storyModel().id, "openrouter/provider/model");
});

const primary = "google/gemini-3.5-flash-lite";
const fallback = "google/gemini-3.1-flash-lite";

test("a failed primary tries 3.1 once", async () => {
  const calls = [];
  const result = await generateWithFallback(
    primary,
    new AbortController().signal,
    async (id) => {
      calls.push(id);
      if (id === primary) throw Error("quota exceeded");
      return "scene";
    },
  );
  assert.equal(result, "scene");
  assert.deepEqual(calls, [primary, fallback]);
});

test("success, cancellation, partial drafts and explicit alternatives never trigger a second call", async () => {
  for (const mode of ["success", "cancel", "partial", "override", "fallback"]) {
    const controller = new AbortController();
    const id =
      mode === "override"
        ? "openrouter/custom"
        : mode === "fallback"
          ? fallback
          : primary;
    const calls = [];
    const result = generateWithFallback(
      id,
      controller.signal,
      async (model, signal, started) => {
        calls.push(model);
        if (mode === "success") return "done";
        if (mode === "cancel") controller.abort();
        if (mode === "partial") started();
        signal.throwIfAborted();
        throw Error("failed");
      },
    );
    if (mode === "success") assert.equal(await result, "done");
    else await assert.rejects(result);
    assert.deepEqual(calls, [id]);
  }
});

test("a stalled primary leaves time for the fallback", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const result = generateWithFallback(
    primary,
    new AbortController().signal,
    async (model, signal) => {
      if (model === primary) {
        return new Promise((_, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason)),
        );
      }
      signal.throwIfAborted();
      return model;
    },
  );
  t.mock.timers.tick(20000);
  assert.equal(await result, fallback);
});

test("an invalid streamed stage can be replaced by a complete fallback scene", async () => {
  const calls = [];
  const scene = await generateWithFallback(
    primary,
    new AbortController().signal,
    async (id, signal, started) => {
      calls.push(id);
      started();
      if (id === primary) throw Error("validation");
      return { focal: "guitar" };
    },
    "stage",
  );
  assert.deepEqual(calls, [primary, fallback]);
  assert.equal(scene.focal, "guitar");
});
