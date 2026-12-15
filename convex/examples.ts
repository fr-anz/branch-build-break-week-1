import { internalMutationGeneric, queryGeneric } from "convex/server";
import { example } from "../lib/scenario";

export const latest = queryGeneric({
  args: {},
  handler: (ctx) => ctx.db.query("examples").order("desc").first(),
});

export const seed = internalMutationGeneric({
  args: {},
  handler: async (ctx) => {
    if (!(await ctx.db.query("examples").first())) {
      await ctx.db.insert("examples", example);
    }
  },
});
