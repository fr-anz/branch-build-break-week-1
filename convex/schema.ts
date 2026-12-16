import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
export default defineSchema({
  journeys: defineTable({
    owner: v.string(),
    runId: v.string(),
    snapshot: v.string(),
    updated: v.number(),
  })
    .index("by_owner_run", ["owner", "runId"])
    .index("by_owner_updated", ["owner", "updated"]),
  shares: defineTable({ snapshot: v.string() }),
  usage: defineTable({ key: v.string(), count: v.number() }).index("by_key", [
    "key",
  ]),
});
