"use client";
import {
  BookOpen,
  Check,
  Share2,
  Brain,
  ArrowUpRight,
  Globe2,
} from "lucide-react";
import { RecapDialog } from "./recap-dialog";
import { useState } from "react";
import type { Run } from "../lib/journey";

export async function library<T>(data: object, timeout = 9000): Promise<T> {
  const response = await fetch("/api/library", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw Error(String(response.status));
  return response.json();
}

function Sources({ urls }: { urls: string[] }) {
  const [visited, setVisited] = useState<string[]>([]);
  return (
    <RecapDialog label="Sources" icon={<BookOpen size={17} aria-hidden />}>
      <p>
        These pages informed the opening of your story. Each link opens in a new
        tab.
      </p>
      <ul className="source-list">
        {[...new Set(urls)].map((url) => {
          const { hostname, pathname, search } = new URL(url);
          const seen = visited.includes(url);
          return (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                title={url}
                onClick={() => {
                  if (!seen) setVisited((previous) => [...previous, url]);
                }}
              >
                <Globe2 size={19} aria-hidden />
                <span>
                  {hostname.replace(/^www\./, "")}
                  {(pathname !== "/" || search) && (
                    <small>
                      {pathname}
                      {search}
                    </small>
                  )}
                </span>
                {seen && (
                  <small className="source-seen">
                    <Check size={14} aria-hidden />
                    Visited
                  </small>
                )}
                <ArrowUpRight size={19} aria-hidden />
              </a>
            </li>
          );
        })}
      </ul>
    </RecapDialog>
  );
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
  const [memoryError, setMemoryError] = useState(false);
  const [status, setStatus] = useState("");
  const [remember, setRemember] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  async function share() {
    setStatus("Creating link…");
    try {
      const id = await library<string>(
        { op: "share", snapshot: JSON.stringify(run) },
        20000,
      );
      setLink(location.origin + "/l/" + id);
      setStatus("");
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setStatus(
        code === "422"
          ? "This life can’t be shared publicly. It stays saved for you."
          : code === "429"
            ? "Branch has reached a daily request limit. Try again after midnight UTC."
            : "Couldn’t share. Try again.",
      );
    }
  }
  return (
    <div className="archive">
      <div className="archive-tools">
        {!!run.sources?.length && <Sources urls={run.sources} />}
        {storage && !replay && (
          <RecapDialog
            label="Share this life"
            icon={<Share2 size={17} aria-hidden />}
          >
            <p>
              Anyone with the link can read your story, choices and outcomes.
              The original prompt stays private. Public links are permanent.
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
            {status && <p role="status">{status}</p>}
          </RecapDialog>
        )}
        {memory && !replay && (
          <RecapDialog label="Memory" icon={<Brain size={17} aria-hidden />}>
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
                  setMemoryError(false);
                  void library({
                    op: "remember",
                    consent: true,
                    snapshot: JSON.stringify(run),
                  })
                    .then(() => setSaved(true))
                    .catch(() => {
                      setRemember(false);
                      setMemoryError(true);
                    })
                    .finally(() => setSending(false));
                }}
              >
                {sending ? "Saving…" : "Save choice summary"}
              </button>
            )}
            {saved && <span>Summary sent</span>}
            {memoryError && (
              <p role="status">Couldn’t save your summary. Try again.</p>
            )}
          </RecapDialog>
        )}
      </div>
      <div className="archive-info">
        <span>
          {replay ? "Read-only replay. " : ""}All events are fictional.
        </span>
        {storage && !replay && (
          <span role="status">
            {saveState === "saved" ? (
              <>
                <Check size={15} aria-hidden /> Life saved
              </>
            ) : saveState === "error" ? (
              "Couldn’t save life"
            ) : (
              "Saving life…"
            )}
          </span>
        )}
      </div>
    </div>
  );
}
