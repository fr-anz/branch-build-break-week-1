import "server-only";
import { cookies } from "next/headers";
import { withAuth } from "@workos-inc/authkit-nextjs";
import { randomBytes } from "node:crypto";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import { authEnabled } from "./auth";
import { allowed } from "./limits";

const url = process.env.NEXT_PUBLIC_CONVEX_URL;
export const localBackend = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(
  url ?? "",
);
export function database() {
  return url
    ? new ConvexHttpClient(url, {
        fetch: (input, init) =>
          fetch(input, {
            ...init,
            signal: AbortSignal.timeout(6000),
            cache: "no-store",
          }),
      })
    : null;
}
export const query = (name: string) =>
  makeFunctionReference<"query">("journeys:" + name);
export const mutation = (name: string) =>
  makeFunctionReference<"mutation">("journeys:" + name);

export async function identity() {
  const db = database();
  const session = authEnabled ? await withAuth() : null;
  if (session?.accessToken) db?.setAuth(session.accessToken);
  const jar = await cookies();
  let guest = jar.get("branch-guest")?.value ?? "";
  if (!/^[a-f0-9]{64}$/.test(guest)) {
    guest = randomBytes(32).toString("hex");
    jar.set("branch-guest", guest, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 31536000,
      secure: process.env.NODE_ENV === "production" && !localBackend,
    });
  }
  return { db, guest, user: session?.user?.id };
}
// Standalone Gemini installs have no persistent backend.
let day = "";
const usage = new Map<string, number>();
export async function consume({
  db,
  guest,
  user,
}: Awaited<ReturnType<typeof identity>>) {
  if (db)
    return db.mutation(mutation("consume"), {
      guest,
      secret: process.env.BRANCH_METER_SECRET ?? "",
    });
  const date = new Date().toISOString().slice(0, 10);
  if (day !== date) {
    usage.clear();
    day = date;
  }
  const key = user ?? guest,
    used = usage.get(key) ?? 0,
    total = usage.get("*") ?? 0;
  if (!allowed(Boolean(user), used, total)) return false;
  usage.set(key, used + 1);
  usage.set("*", total + 1);
  return true;
}
export async function report(area: "library" | "generation") {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  const sentry = await import("@sentry/nextjs");
  sentry.captureMessage("Branch " + area + " failed", "error");
}
