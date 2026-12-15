import { mutationGeneric, queryGeneric, type Auth } from "convex/server";
import { v } from "convex/values";
import { lifeSchema } from "../lib/life";
import { simulation } from "../lib/simulation";

async function owner(auth: Auth, guest: string) {
  const user = await auth.getUserIdentity();
  if (user) return user.tokenIdentifier;
  // Anonymous saves are scoped to one browser on the local backend only.
  if (/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(process.env.CONVEX_CLOUD_URL ?? "") &&
      /^[a-f0-9]{64}$/.test(guest)) return "guest:" + guest;
  throw Error("Sign in to access saved timelines.");
}

export const save = mutationGeneric({
  args: { guest: v.string(), snapshot: v.string() },
  handler: async (ctx, args) => {
    const key = await owner(ctx.auth, args.guest);
    if (args.snapshot.length > 200000) throw Error("Snapshot too large");
    const raw = JSON.parse(args.snapshot);
    const game = raw.version === 2 ? lifeSchema.parse(raw) : simulation.parse(raw);
    return ctx.db.insert("simulations", { owner: key, question: game.version === 2 ? game.prompt : game.settings.question, snapshot: JSON.stringify(game) });
  },
});

export const list = queryGeneric({
  args: { guest: v.string() },
  handler: async (ctx, args) => {
    const key = await owner(ctx.auth, args.guest);
    const rows = await ctx.db.query("simulations").withIndex("by_owner", q => q.eq("owner", key)).order("desc").take(20);
    return rows.map(row => ({ id: row._id, date: row._creationTime, question: row.question, version: JSON.parse(row.snapshot).version }));
  },
});

const ref = { guest: v.string(), id: v.id("simulations") };
export const load = queryGeneric({
  args: ref,
  handler: async (ctx, args) => {
    const key = await owner(ctx.auth, args.guest);
    const row = await ctx.db.get(args.id);
    if (row?.owner !== key) throw Error("Unavailable");
    return row.snapshot;
  },
});
export const remove = mutationGeneric({
  args: ref,
  handler: async (ctx, args) => {
    const key = await owner(ctx.auth, args.guest);
    const row = await ctx.db.get(args.id);
    if (row?.owner !== key) throw Error("Unavailable");
    await ctx.db.delete(args.id);
  },
});
