import { lifeSchema, type Life } from "./life";
import { simulation, type Game } from "./simulation";

export type Entry = { version?: number; id: string; date: number; question: string };
const storageKey = "branch.saved.v1";
const remote = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);
export const locationLabel = remote ? "Convex" : "this browser";

function guestKey() {
  let key = localStorage.getItem("branch.guest");
  if (!key) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("branch.guest", key);
  }
  return key;
}

async function library(op: "list" | "save" | "load" | "remove", data: { id?: string; snapshot?: string } = {}) {
  if (remote) {
    const response = await fetch("/api/library", {
      method: "POST", headers: { "Content-Type": "application/json", "x-branch-guest": guestKey() },
      body: JSON.stringify({ op, ...data }), signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw Error("Convex unavailable. Check sign-in or run npm run backend. Your current map is intact.");
    return response.json();
  }
  const rows: (Entry & { snapshot: string })[] = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
  if (op === "list") return rows;
  if (op === "load") return rows.find(row => row.id === data.id)?.snapshot;
  if (op === "save" && data.snapshot) {
    const raw = JSON.parse(data.snapshot);
    const question = raw.version===2 ? lifeSchema.parse(raw).prompt : simulation.parse(raw).settings.question;
    rows.unshift({ version: raw.version, id: crypto.randomUUID(), date: Date.now(), snapshot: data.snapshot, question });
  }
  localStorage.setItem(storageKey, JSON.stringify(rows.filter(row => row.id !== data.id)));
}

export const listGames = async (version=1): Promise<Entry[]> => (await library("list")).filter((item:Entry)=>(item.version??1)===version);
export const loadLife = async (id: string) => lifeSchema.parse(JSON.parse(await library("load",{id})));
export async function saveGame(game: Game | Life) {
  const snapshot=JSON.stringify(game);
  if (remote && snapshot.length>200000) throw Error("This map is too large for a Convex snapshot. Its browser draft remains available.");
  return library("save", { snapshot });
}
export const loadGame = async (id: string) => simulation.parse(JSON.parse(await library("load", { id })));
export const removeGame = (id: string) => library("remove", { id });

// Only the game travels in the fragment. No owner credentials or database IDs.
export async function shareLink(game: Game | Life) {
  const snapshot=JSON.stringify(game);
  if (snapshot.length>200000) throw Error("This map is too large for a share link.");
  const stream = new Blob([snapshot]).stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return location.origin + (game.version===2 ? "/#life=" : "/classic#view=") + btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""));
}

export const readLink = async (hash:string) => simulation.parse(await unpack(hash));
export const readLife = async (hash:string) => lifeSchema.parse(await unpack(hash));
async function unpack(hash: string) {
  if (hash.length > 300000) throw Error("Link too large");
  const bytes = Uint8Array.from(atob(hash.slice(6)), c => c.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const decoder = new TextDecoder();
  let json = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    json += decoder.decode(value, { stream: true });
    if (json.length > 200000) { await reader.cancel(); throw Error("Map too large"); }
  }
  return JSON.parse(json + decoder.decode());
}
