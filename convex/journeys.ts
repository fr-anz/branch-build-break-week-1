import type schema from "./schema";
import type {
  DataModelFromSchemaDefinition,
  MutationBuilder,
  QueryBuilder,
} from "convex/server";
import { mutationGeneric, queryGeneric, type Auth } from "convex/server";
import { v } from "convex/values";
import { serialize } from "../lib/library";
import { allowed } from "../lib/limits";

type Model = DataModelFromSchemaDefinition<typeof schema>;
const mutation: MutationBuilder<Model, "public"> = mutationGeneric;
const query: QueryBuilder<Model, "public"> = queryGeneric;
const local = () =>
  /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(
    process.env.CONVEX_CLOUD_URL ?? "",
  );
async function owner(auth: Auth, guest: string, meter = false) {
  const user = await auth.getUserIdentity();
  if (user) return "user:" + user.subject;
  if ((local() || meter) && /^[a-f0-9]{64}$/.test(guest))
    return "guest:" + guest;
  throw Error("Sign in required");
}
const guest = v.string(),
  snapshot = v.string();
export const save = mutation({
  args: { guest, snapshot, runId: v.string() },
  handler: async (ctx, args) => {
    const key = await owner(ctx.auth, args.guest);
    if (!/^[a-f0-9-]{36}$/.test(args.runId)) throw Error("Invalid id");
    const row = await ctx.db
      .query("journeys")
      .withIndex("by_owner_run", (q) =>
        q.eq("owner", key).eq("runId", args.runId),
      )
      .unique();
    const data = {
      owner: key,
      runId: args.runId,
      snapshot: serialize(args.snapshot),
      updated: Date.now(),
    };
    if (row) await ctx.db.replace(row._id, data);
    else await ctx.db.insert("journeys", data);
  },
});
export const latest = query({
  args: { guest },
  handler: async (ctx, args) => {
    const key = await owner(ctx.auth, args.guest);
    const row = await ctx.db
      .query("journeys")
      .withIndex("by_owner_updated", (q) => q.eq("owner", key))
      .order("desc")
      .first();
    return row ? { snapshot: row.snapshot, runId: row.runId } : null;
  },
});
export const share = mutation({
  args: { guest, snapshot },
  handler: async (ctx, args) => {
    await owner(ctx.auth, args.guest);
    return ctx.db.insert("shares", {
      snapshot: serialize(args.snapshot, true),
    });
  },
});
export const replay = query({
  args: { id: v.id("shares") },
  handler: async (ctx, { id }) => (await ctx.db.get(id))?.snapshot ?? null,
});
export const consume = mutation({
  args: { guest, secret: v.string() },
  handler: async (ctx, args) => {
    if (
      !local() &&
      (!process.env.BRANCH_METER_SECRET ||
        args.secret !== process.env.BRANCH_METER_SECRET)
    )
      throw Error("Unauthorized");
    const key = await owner(ctx.auth, args.guest, true);
    const day = new Date().toISOString().slice(0, 10);
    const keys = [day + ":" + key, day];
    const rows = await Promise.all(
      keys.map((k) =>
        ctx.db
          .query("usage")
          .withIndex("by_key", (q) => q.eq("key", k))
          .unique(),
      ),
    );
    if (
      !allowed(
        key.startsWith("user:"),
        rows[0]?.count ?? 0,
        rows[1]?.count ?? 0,
      )
    )
      return false;
    for (const [i, row] of rows.entries()) {
      if (row) await ctx.db.patch(row._id, { count: row.count + 1 });
      else await ctx.db.insert("usage", { key: keys[i], count: 1 });
    }
    return true;
  },
});
