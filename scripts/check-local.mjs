import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { birth, localStart, examples, take } from "../lib/life.ts";
import { start, play } from "../lib/simulation.ts";

const address = "http://127.0.0.1:3187";
const owner = randomBytes(32).toString("hex");
const stranger = randomBytes(32).toString("hex");
const request = (guest, op, args = {}) => fetch(address + "/api/library", {
  method: "POST",
  headers: { "content-type": "application/json", "x-branch-guest": guest },
  body: JSON.stringify({ op, ...args }),
});
const life=birth(examples[0],localStart(examples[0]),"local");
life.nodes[0].moment.story = "The rain fell across Manila. ".repeat(30).trim();
for (const game of [await play(start(), { type: "choose", index: 0 }), await take(life,0,"Talk to Miguel")]) {
  const response = await request(owner, "save", { snapshot: JSON.stringify(game) });
  assert.equal(response.status, 200, "Run the local frontend and anonymous Convex backend first.");
  const id = await response.json();
  try {
    const rows = await (await request(owner, "list")).json();
    assert.equal(rows[0].id, id);
    assert.deepEqual(await (await request(stranger, "list")).json(), []);
    assert.equal((await request(stranger, "load", { id })).ok, false);
    assert.equal((await request(stranger, "remove", { id })).ok, false);
    assert.deepEqual(JSON.parse(await (await request(owner, "load", { id })).json()), game);
  } finally {
    assert.equal((await request(owner, "remove", { id })).ok, true);
  }
  assert.deepEqual(await (await request(owner, "list")).json(), []);
  console.log("Local Convex snapshot v"+game.version+" round trip and guest isolation passed.");
}
