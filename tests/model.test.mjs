import test from "node:test";
import assert from "node:assert/strict";
import { storyModel } from "../lib/model.ts";

test("Flash-Lite is the default and explicit models keep their own credentials", (t) => {
  const original = process.env;
  t.after(() => { process.env = original; });
  process.env = {};
  assert.equal(storyModel(), null);
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test";
  assert.equal(storyModel().id, "google/gemini-3.1-flash-lite");
  process.env.GEMINI_MODEL = "custom";
  assert.equal(storyModel().id, "google/custom");
  process.env.STORY_MODEL = "openrouter/provider/model";
  assert.equal(storyModel(), null);
  process.env.OPENROUTER_API_KEY = "test";
  assert.equal(storyModel().id, "openrouter/provider/model");
});
