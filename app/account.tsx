import { getSignInUrl, signOut, withAuth } from "@workos-inc/authkit-nextjs";
import { Supermemory } from "supermemory";
import { example } from "../lib/scenario";
import Preference from "./preference";

async function preference(_: string, form: FormData) {
  "use server";
  const { user } = await withAuth();
  if (!user || !process.env.SUPERMEMORY_API_KEY) return "Sign in to use memory.";
  try {
    const memory = new Supermemory();
    if (form.get("op") === "recall") {
      const { results } = await memory.search(user.id, { query: "Preferred work style", searchMode: "chunks", limit: 3 });
      const match = results.map(r => example.paths.find(p => r.chunk?.includes("Preferred work style: " + p.title))).find(Boolean);
      return match ? "Saved preference · " + match.title : "No indexed preference found.";
    }
    const path = example.paths.find(p => p.title === form.get("path"));
    if (!path || form.get("op") !== "save") return "Choose a work style.";
    await memory.add(user.id, { content: `Preferred work style: ${path.title}`, id: "work-style" });
    return "Preference submitted.";
  } catch {
    return "Memory is unavailable. Your simulation is unaffected.";
  }
}

export default async function Account() {
  const { user } = await withAuth();
  if (!user) return <a href={await getSignInUrl()}>Sign in</a>;
  return <div className="flex gap-3 flex-wrap">
    {process.env.SUPERMEMORY_API_KEY && <Preference action={preference} />}
    <form action={async () => { "use server"; await signOut(); }}><button>Sign out</button></form>
  </div>;
}
