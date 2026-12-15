import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  simulations: defineTable({ owner: v.string(), snapshot: v.string(), question: v.string() }).index("by_owner", ["owner"]),
  examples: defineTable({
    question: v.string(),
    paths: v.array(v.object({
      title: v.string(),
      monthlyNet: v.number(),
      tradeoff: v.string(),
    })),
  }),
});
