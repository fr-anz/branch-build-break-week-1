"use client";
import { useState } from "react";
import type { Run } from "../lib/journey";

export async function library<T>(data: object): Promise<T> {
  const response = await fetch("/api/library", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw Error("Unavailable");
  return response.json();
}

export function Archive({
  run,
  storage,
  memory,
  replay,
  saveState,
}: {
  run: Run;
  storage: boolean;
  memory: boolean;
  replay: boolean;
  saveState: "saving" | "saved" | "error";
}) {
  const [link, setLink] = useState("");
  const [status, setStatus] = useState("");
  const [remember, setRemember] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  async function share() {
    setStatus("Creating link…");
    try {
      const id = await library<string>({
        op: "share",
        snapshot: JSON.stringify(run),
      });
      setLink(location.origin + "/l/" + id);
      setStatus("");
    } catch {
      setStatus("Couldn’t share. Try again.");
    }
  }
  return (
    <div className="archive">
      <span>{replay ? "Read-only replay. " : ""}All events are fictional.</span>
      {storage && !replay && saveState !== "error" && (
        <span role="status">
          {saveState === "saved" ? "Life saved" : "Saving life…"}
        </span>
      )}
      {!!run.sources?.length && (
        <details>
          <summary>Opening sources</summary>
          {run.sources.map((url, i) => (
            <a key={i} href={url} target="_blank" rel="noreferrer">
              {new URL(url).hostname}{" "}
            </a>
          ))}
        </details>
      )}
      {storage && !replay && (
        <details>
          <summary>Share this life</summary>
          <p>
            Anyone with the link can read your story, choices and outcomes. The
            original prompt stays private. Public links are permanent.
          </p>
          {link ? (
            <>
              <a href={link}>{link}</a>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    setStatus("Link copied.");
                  } catch {
                    setStatus("Select the link to copy it manually.");
                  }
                }}
              >
                Copy link
              </button>
            </>
          ) : (
            <button disabled={status === "Creating link…"} onClick={share}>
              Create public read-only link
            </button>
          )}
        </details>
      )}
      {memory && !replay && (
        <details>
          <summary>Memory</summary>
          <label>
            <input
              type="checkbox"
              checked={remember}
              disabled={saved || sending}
              onChange={(e) => setRemember(e.target.checked)}
            />{" "}
            Remember my choices across lives with Supermemory
          </label>
          {remember && !saved && (
            <button
              disabled={sending}
              onClick={() => {
                setSending(true);
                setStatus("");
                void library({
                  op: "remember",
                  consent: true,
                  snapshot: JSON.stringify(run),
                })
                  .then(() => setSaved(true))
                  .catch(() => {
                    setRemember(false);
                    setStatus("Couldn’t save your summary. Try again.");
                  })
                  .finally(() => setSending(false));
              }}
            >
              {sending ? "Saving…" : "Save choice summary"}
            </button>
          )}
          {saved && <span>Summary sent</span>}
        </details>
      )}
      {status && <span role="status">{status}</span>}
    </div>
  );
}
