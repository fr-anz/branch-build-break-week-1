import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { checkEnvironment } from "../lib/check-env.mjs";

test("public settings and model names reject credentials without printing them", () => {
  const secret = "private-value-for-testing";
  const env = {
    OPENAI_API_KEY: secret,
    NEXT_PUBLIC_CONVEX_URL: "https://example.convex.cloud",
    NEXT_PUBLIC_SENTRY_DSN: "https://public@example.invalid/1",
    STORY_MODEL: "openai/gpt-5.6-luna",
  };
  assert.doesNotThrow(() => checkEnvironment(env));
  for (const [name, value] of Object.entries({
    NEXT_PUBLIC_OPENAI_API_KEY: "short",
    NEXT_PUBLIC_OTHER: "https://example.invalid/" + secret,
    STORY_MODEL: "openai/" + secret,
    GEMINI_MODEL: "AIza" + "A".repeat(35),
  })) {
    assert.throws(
      () => checkEnvironment({ ...env, [name]: value }),
      (error) => error.message.includes(name) && !error.message.includes(value),
    );
  }
});

test("provider errors cannot echo credentials into the benchmark logs", () => {
  const marker = "synthetic-private-value";
  const mock = `globalThis.fetch = async () => Response.json({
    error: {message: process.env.OPENAI_API_KEY, type: "invalid_request_error", code:"invalid_api_key"}
  }, {status:401});`;
  const result = spawnSync(
    process.execPath,
    [
      "--import=data:text/javascript," + encodeURIComponent(mock),
      "--experimental-test-module-mocks",
      "scripts/benchmark.mjs",
      "1",
    ],
    {
      env: { OPENAI_API_KEY: marker, STORY_MODEL: "openai/gpt-5.6-luna" },
      timeout: 15000,
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 1);
  assert.ok(!(result.stdout + result.stderr).includes(marker));
  assert.match(result.stderr, /Generation 503/);
});
