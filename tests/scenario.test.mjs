import assert from "node:assert/strict";
import test from "node:test";
import { example, projectBalance } from "../lib/scenario.ts";

test("six-month sample responds to savings changes", () => {
  const balances = cash => example.paths.map(path => projectBalance(cash, path.monthlyNet, 6).balance);
  assert.deepEqual(balances(12000), [1200, 9600, 17400]);
  assert.deepEqual(balances(3000), [-7800, 600, 8400]);
});

test("a gap starts only when the balance goes below zero", () => {
  assert.deepEqual(projectBalance(3000, -500, 6), { balance: 0, firstShortfall: null });
  assert.deepEqual(projectBalance(3000, -500, 7), { balance: -500, firstShortfall: 7 });
  assert.equal(projectBalance(3000, -1800, 6).firstShortfall, 2);
  assert.equal(projectBalance(0, -1, 1).firstShortfall, 1);
});

test("flat and positive monthly changes have no funding gap", () => {
  assert.deepEqual(projectBalance(0, 0, 24), { balance: 0, firstShortfall: null });
  assert.deepEqual(projectBalance(0, 100000, 24), { balance: 2400000, firstShortfall: null });
});
