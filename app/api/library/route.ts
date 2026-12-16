import { z } from "zod";
import {
  identity,
  consume,
  mutation,
  query,
  report,
  localBackend,
} from "../../../lib/server";
import { decode, MAX_BYTES } from "../../../lib/library";
import { reviewShare } from "../../../lib/safety";
const snapshot = z.string().max(MAX_BYTES);
const input = z.discriminatedUnion("op", [
  z.object({ op: z.literal("latest") }),
  z.object({ op: z.literal("save"), snapshot, runId: z.uuid() }),
  z.object({ op: z.literal("share"), snapshot }),
  z.object({ op: z.literal("remember"), snapshot, consent: z.literal(true) }),
]);
export async function POST(request: Request) {
  if (
    URL.parse(request.headers.get("origin") ?? "")?.host !==
      request.headers.get("host") ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const data = parsed.data;
  let run;
  try {
    if (data.op !== "latest") run = decode(data.snapshot, data.op !== "save");
  } catch {
    return new Response(null, { status: 400 });
  }
  try {
    const { db, guest, user } = await identity();
    if (data.op === "remember") {
      if (!user || !process.env.SUPERMEMORY_API_KEY)
        return new Response(null, { status: 403 });
      const { rememberLife } = await import("../../../lib/partners");
      await rememberLife(user, run!);
      return Response.json(true);
    }
    if (!db || (!user && !localBackend))
      return new Response(null, { status: 403 });
    if (data.op === "share") {
      if (!(await consume({ db, guest, user })))
        return new Response(null, { status: 429 });
      const signal = AbortSignal.any([
        request.signal,
        AbortSignal.timeout(15000),
      ]);
      if (!(await reviewShare(run, signal)))
        return new Response(null, { status: 422 });
    }
    const { op, ...args } = data;
    const result =
      op === "latest"
        ? await db.query(query(op), { guest })
        : await db.mutation(mutation(op), { guest, ...args });
    return Response.json(result ?? null);
  } catch {
    void report("library");
    return new Response(null, { status: 503 });
  }
}
