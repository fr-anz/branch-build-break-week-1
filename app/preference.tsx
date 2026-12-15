"use client";

import { useActionState } from "react";
import { example } from "../lib/scenario";

export default function Preference({ action }: { action: (previous: string, form: FormData) => Promise<string> }) {
  const [message, submit, pending] = useActionState(action, "");
  return <details>
    <summary>Work style</summary>
    <form action={submit} className="flex gap-2 flex-wrap items-center">
      <select name="path" aria-label="Preferred work style">
        {example.paths.map(p => <option key={p.title}>{p.title}</option>)}
      </select>
      <button disabled={pending} name="op" value="save">Save to Supermemory</button>
      <button disabled={pending} name="op" value="recall">Recall from Supermemory</button>
      <span role="status">{pending ? "Working…" : message}</span>
    </form>
  </details>;
}
