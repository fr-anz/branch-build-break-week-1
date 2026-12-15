"use client";
import { useState, useEffect } from "react";
import Realm from "../realm";
import type { World, RealmPhase } from "../../lib/world";

function sample(
  setting: string,
  biome: World["biome"],
  architecture: World["architecture"],
  time: World["time"],
  weather: World["weather"],
  mood: World["mood"],
  shot: World["shot"],
  palette: string,
  density: number,
  prosperity: number,
  ...kinds: World["landmarks"][number]["kind"][]
): World {
  return {
    setting,
    biome,
    architecture,
    time,
    weather,
    mood,
    shot,
    palette: palette.split(" "),
    density,
    prosperity,
    landmarks: kinds.map((kind, i) => ({
      kind,
      label: kind,
      scale: i ? 0.78 : 1,
    })),
    characters: [
      { name: "Mia", role: "Friend", mood: "excited" },
      { name: "Jules", role: "Colleague", mood: "neutral" },
    ],
  };
}
const scenes = [
  sample(
    "Ares colony",
    "space",
    "futuristic",
    "night",
    "dust",
    "hopeful",
    "wide",
    "#211c49 #75bcee #ff6642",
    46,
    81,
    "rocket",
    "lab",
    "tower",
  ),
  sample(
    "Makati startup",
    "city",
    "modern",
    "night",
    "rain",
    "tense",
    "street",
    "#141639 #39cdeb #ff438b",
    96,
    74,
    "office",
    "shop",
    "vehicle",
  ),
  sample(
    "Lost sanctuary",
    "desert",
    "ruined",
    "dusk",
    "dust",
    "somber",
    "wide",
    "#74425c #ebae65 #f66c42",
    8,
    14,
    "ruin",
    "fire",
    "monument",
  ),
  sample(
    "Polar station",
    "arctic",
    "industrial",
    "night",
    "aurora",
    "eerie",
    "street",
    "#192757 #adddef #52ffe2",
    12,
    75,
    "lab",
    "vehicle",
    "tower",
  ),
  sample(
    "Village hearth",
    "interior",
    "traditional",
    "dusk",
    "clear",
    "joyful",
    "close",
    "#4a2330 #eda65e #e35332",
    25,
    49,
    "fire",
    "market",
    "tree",
  ),
  sample(
    "Hadal outpost",
    "underwater",
    "futuristic",
    "day",
    "fog",
    "calm",
    "wide",
    "#09194b #31b5dc #5bffe9",
    40,
    87,
    "lab",
    "tree",
    "monument",
  ),
  sample(
    "Final match",
    "suburb",
    "grand",
    "night",
    "clear",
    "triumphant",
    "wide",
    "#182753 #e55752 #ffd455",
    57,
    92,
    "stadium",
    "crowd",
  ),
  sample(
    "Cedar glade",
    "forest",
    "natural",
    "dawn",
    "fog",
    "hopeful",
    "street",
    "#415476 #f7bf71 #f89943",
    76,
    63,
    "tree",
    "tent",
    "fire",
  ),
];
const phases: RealmPhase[] = [
  "forming",
  "idle",
  "flash",
  "flash",
  "outcome",
  "ending",
];
export default function Lab() {
  const [index, select] = useState(0),
    [step, set] = useState(1),
    [play, run] = useState(false);
  useEffect(() => {
    if (!play) return;
    const timer = setTimeout(() => {
      if (step === 5) run(false);
      else set(step + 1);
    }, [2200, 3600, 1600, 1600, 3500, 3000][step]);
    return () => clearTimeout(timer);
  }, [step, play]);
  const w = scenes[index],
    world =
      step === 0
        ? null
        : step === 2 || step === 3
          ? scenes[(index + step - 1) % scenes.length]
          : step >= 4
            ? {
                ...w,
                prosperity: Math.min(100, w.prosperity + 24),
                density: Math.min(100, w.density + 17),
              }
            : w;
  return (
    <main style={{ position: "fixed", inset: 0, width: "100%", padding: 0 }}>
      <Realm
        world={world}
        phase={phases[step]}
        vitals={{ health: 85, joy: 81, wealth: 52, skill: 73 }}
        year={step === 5 ? 7 : 1}
        beat={index + "-" + step}
      />
      <div
        style={{
          position: "absolute",
          top: 14,
          left: 14,
          right: "auto",
          display: "flex",
          flexWrap: "wrap",
          gap: 14,
          padding: "10px 16px",
          background: "#070e1bcc",
          border: "1px solid #ffffff33",
          borderRadius: 12,
          color: "white",
          colorScheme: "dark",
          font: "14px system-ui",
        }}
      >
        <select
          aria-label="Setting"
          value={index}
          onChange={(e) => {
            select(+e.target.value);
            set(1);
            run(false);
          }}
        >
          {scenes.map((s, i) => (
            <option key={i} value={i}>
              {s.setting}
            </option>
          ))}
        </select>
        <select
          aria-label="Phase"
          value={step}
          onChange={(e) => {
            set(+e.target.value);
            run(false);
          }}
        >
          {phases.map((s, i) => (
            <option key={i} value={i}>
              {s} {s === "flash" ? i - 1 : ""}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            if (!play) set(0);
            run(!play);
          }}
        >
          {play ? "Pause" : "▶ Cycle"}
        </button>
      </div>
    </main>
  );
}
