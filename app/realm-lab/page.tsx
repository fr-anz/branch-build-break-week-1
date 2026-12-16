"use client";
import { useState, useEffect } from "react";
import { cleanStage, applyChanges, player, type Change } from "../../lib/stage";
import { catalogue } from "../../lib/catalog";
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
    "Cebu pier · Dr. Aris",
    "coast",
    "industrial",
    "dusk",
    "clear",
    "hopeful",
    "street",
    "#243954 #e58669 #f1bd73",
    45,
    48,
    "boat",
  ),
  sample(
    "Recording studio · Emi",
    "interior",
    "modern",
    "day",
    "clear",
    "calm",
    "street",
    "#263650 #715b84 #82dfdb",
    30,
    60,
    "studio",
  ),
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
  const [item, browse] = useState("");
  const [count, assemble] = useState(0);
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
  useEffect(() => {
    if (step !== 0) return;
    assemble(0);
    const id = setInterval(() => assemble((n) => Math.min(5, n + 1)), 380);
    return () => clearInterval(id);
  }, [step, index]);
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
  const name = index ? "Emi" : "Dr. Aris";
  const props = item
    ? [{ id: "sample", noun: item, catalog: item, relation: "right_of" }]
    : index
      ? [
          {
            id: "instrument",
            noun: "Guitar",
            relation: "behind",
            color: "#ca5a39",
          },
          { id: "desk", noun: "Desk", relation: "right_of", anchor: name },
          { id: "mac", noun: "Laptop", relation: "on", anchor: "desk" },
        ]
      : [
          { id: "ride", noun: "Black SUV", relation: "behind", anchor: name },
          {
            id: "reef",
            noun: "Coral cluster",
            relation: "left_of",
            color: "#e56951",
          },
          {
            id: "vessel",
            noun: "Fishing boat",
            relation: "far_background",
            anchor: "reef",
          },
        ];
  const staged = index < 2 || !!item;
  const base = staged
    ? cleanStage(
        w,
        {
          actors: [
            { id: "you", action: "listen", target: name },
            ...(!item && (!step ? count >= 1 : true)
              ? [
                  {
                    id: name,
                    action: "point",
                    target: "you",
                    appearance: {
                      outfit: "#ba684e",
                      hair: "#534354",
                      accessory: "glasses",
                    },
                  },
                ]
              : []),
          ],
          props: [
            {
              id: "token",
              noun: index ? "Contract" : "Notebook",
              relation: "held_by",
              anchor: "you",
            },
            ...props.slice(0, step ? 5 : Math.max(0, count - 1)),
          ],
          token: "token",
          shot: item ? "wide" : "street",
          focal: item ? "sample" : "you",
        },
        {
          you: player({
            age: 26,
            focus: index ? "Music" : "Marine",
            name: "Ana",
          }),
        },
      )
    : undefined;
  const changes: Change[] =
    step === 2
      ? [
          { op: "remove", id: index ? "instrument" : "ride" },
          { op: "actor", id: name, action: "walk_away", target: "you" },
        ]
      : step === 3
        ? [
            { op: "actor", id: "you", action: "slump" },
            { op: "backdrop", weather: "rain", time: "night" },
            { op: "add", id: "bills", noun: "Bills", relation: "near" },
          ]
        : [
            { op: "actor", id: "you", action: "celebrate" },
            { op: "actor", id: name, action: "give", target: "you" },
            {
              op: "transform",
              id: "token",
              color: "#eab850",
              state: "Signed",
              anchor: name,
              relation: "held_by",
            },
            {
              op: "add",
              id: "award",
              noun: "Trophy",
              relation: "in_front_of",
              anchor: name,
            },
          ];
  const stage = base && step >= 2 ? applyChanges(base, changes) : base;
  return (
    <main style={{ position: "fixed", inset: 0, width: "100%", padding: 0 }}>
      <Realm
        world={stage?.backdrop ?? world}
        stage={stage}
        base={base}
        phase={phases[step]}
        vitals={{ health: 85, joy: 81, wealth: 52, skill: 73 }}
        year={step === 5 ? 7 : 1}
        beat={index + "-" + step + item}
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
            browse("");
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
        <select
          aria-label="Catalogue"
          value={item}
          onChange={(e) => {
            browse(e.target.value);
            set(1);
            run(false);
          }}
        >
          <option value="">Scene props</option>
          {Object.keys(catalogue).map((id) => (
            <option key={id}>{id}</option>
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
