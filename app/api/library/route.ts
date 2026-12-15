import { withAuth } from "@workos-inc/authkit-nextjs";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import { z } from "zod";
import { authEnabled } from "../../../lib/auth";

const input = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list") }),
  z.object({ op: z.literal("save"), snapshot: z.string().max(200000) }),
  z.object({ op: z.literal("load"), id: z.string().max(100) }),
  z.object({ op: z.literal("remove"), id: z.string().max(100) }),
]);

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url || !request.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 403 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  try {
    const client = new ConvexHttpClient(url, {
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(6000), cache: "no-store" }),
    });
    const session = authEnabled ? await withAuth() : null;
    if (session?.accessToken) client.setAuth(session.accessToken);
    const guest = session?.user ? "" : request.headers.get("x-branch-guest") ?? "";
    const { op, ...args } = parsed.data;
    const name = "simulations:" + op;
    const result = op === "save" || op === "remove"
      ? await client.mutation(makeFunctionReference<"mutation">(name), { guest, ...args })
      : await client.query(makeFunctionReference<"query">(name), { guest, ...args });
    return Response.json(result ?? null);
  } catch {
    return new Response(null, { status: 503 });
  }
}
