import type { World } from "../../lib/world";

export function district(setting: string) {
  if (
    /\b(japan|tokyo|kyoto|osaka|yokohama|shibuya|shinjuku|asakusa|sapporo|izakaya)\b|日本|東京|大阪/i.test(
      setting,
    )
  )
    return "japan";
  if (
    /\b(philippines|manila|quezon city|cebu|davao|makati|bgc|taguig|iloilo|pasig|palawan|barangay|sari.sari)\b/i.test(
      setting,
    )
  )
    return "philippines";
  if (
    /\b(paris|lyon|bordeaux|nice france|marseille|montmartre)\b/i.test(setting)
  )
    return "france";
  return "local";
}

type Draw = (
  shape: "box" | "ball" | "tube" | "roof" | "ring",
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  rz?: number,
  ry?: number,
  bright?: boolean,
  rx?: number,
) => void;

// The same instancing batches as the rest of the world. Set dressing stays
// behind the playable floor, including when the camera orbits the cast.
export function placeDetails(w: World, draw: Draw) {
  const region = district(w.setting),
    night = w.time === "night" || w.time === "dusk";
  const cream = "#f0d7ac",
    iron = "#263442",
    timber = "#79452d",
    paper = night ? "#ffbf67" : "#e8cc99";
  const box = (
    ...args: Parameters<Draw> extends [string, ...infer R] ? R : never
  ) => draw("box", ...args);
  const bulb = (x: number, y: number, z: number, c: string) =>
    draw("ball", x, y, z, 0.32, 0.45, 0.32, c, 0, 0, true);
  function planter(x: number, z: number, h: number) {
    draw("tube", x, 0.22, z, 0.48, 0.44, 0.48, "#aa5a38");
    draw("tube", x, h * 0.5 + 0.26, z, 0.066, h, 0.066, timber);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      draw(
        "ball",
        x + 0.21 * Math.cos(a),
        h + 0.15 + (i % 3) * 0.13,
        z + 0.21 * Math.sin(a),
        0.22,
        0.75,
        0.13,
        i % 2 ? "#487858" : "#83aa60",
        -0.85,
        a,
      );
    }
  }
  if (w.biome === "interior") {
    const cafe =
      /café|cafe|ramen|restaurant|coffee|izakaya|bistro|bakery/i.test(
        w.setting,
      );
    if (cafe) {
      box(0, 0.54, -4.82, 8, 1.08, 1, timber);
      box(0, 1.12, -4.82, 8.2, 0.12, 1.16, cream);
      for (let i = -19; i <= 19; i++)
        box(i * 0.2, 0.56, -4.303, 0.045, 1, 0.04, "#522f28");
      for (let i = -2; i <= 2; i++) {
        const x = i * 1.42;
        box(x, 3.28, -4.45, 0.024, 2, 0.024, iron);
        bulb(x, 2.23, -4.45, paper);
        draw("tube", x, 2.45, -4.45, 0.38, 0.08, 0.38, iron);
        if (region === "japan") {
          for (let j = -1; j <= 1; j++)
            draw(
              "tube",
              x,
              2.23 + 0.106 * j,
              -4.45,
              0.326,
              0.016,
              0.326,
              "#ac4336",
            );
        }
      }
      box(-1.9, 1.55, -4.8, 1.32, 0.76, 0.68, "#517976");
      box(-1.9, 1.47, -4.435, 1.17, 0.45, 0.06, iron);
      for (let i = 0; i < 3; i++) {
        draw("tube", -2.28 + i * 0.37, 1.35, -4.34, 0.15, 0.17, 0.15, cream);
        draw("tube", -2.28 + i * 0.37, 1.98, -4.76, 0.18, 0.12, 0.18, cream);
      }
      planter(3.68, -3.94, 1.42);
    } else if (/observatory|planetarium/i.test(w.setting)) {
      // Star chart and brass dome ribs behind the observation floor.
      box(0, 2.6, -5.51, 9.5, 5.2, 0.08, "#132043");
      for (let i = 0; i < 70; i++) {
        const x = 4.45 * Math.sin(i * 31.5),
          y = 2.62 + 2.35 * Math.sin(i * 11.68);
        const d = i % 9 === 0 ? 0.09 : 0.039;
        draw("ball", x, y, -5.45, d, d, d, cream, 0, 0, true);
      }
      for (let i = -2; i <= 2; i++)
        box(i * 2.31, 2.6, -5.34, 0.085, 5.2, 0.14, "#c08854");
      box(0, 0.51, -5.13, 9.5, 1.02, 0.4, iron);
      box(0, 1.04, -5.12, 9.5, 0.06, 0.54, timber);
    } else if (
      /living room|apartment|lounge|family room|sitting room|at home/i.test(
        w.setting,
      )
    ) {
      // Keep permanent scenery outside the actor and prop layout.
      const upholstery = "#497374";
      box(-0.85, 0.33, -4.66, 2.92, 0.5, 1.05, upholstery);
      box(-0.85, 0.82, -5.04, 2.92, 0.94, 0.27, upholstery);
      for (const side of [-1, 1]) {
        box(-0.85 + side * 1.37, 0.59, -4.64, 0.24, 0.73, 1.04, upholstery);
        box(-0.85 + side * 0.62, 0.62, -4.58, 1.21, 0.17, 0.79, "#739491");
        box(
          -0.85 + side * 0.87,
          0.94,
          -4.78,
          0.52,
          0.5,
          0.21,
          side < 0 ? paper : "#c36742",
          side * 0.14,
        );
        box(-0.85 + side * 1.18, 0.09, -4.27, 0.12, 0.18, 0.12, timber);
      }
      for (const x of [-3.7, 3.7]) {
        for (let i = 0; i < 6; i++)
          box(
            x + i * 0.12,
            1.95,
            -5.45,
            0.13,
            3.84,
            0.15 + (i % 2) * 0.1,
            "#bb7858",
          );
      }
      box(1.75, 1.04, -5, 1.72, 2.08, 0.42, timber);
      for (let i = 0; i < 4; i++) {
        box(1.75, 0.31 + i * 0.49, -4.75, 1.58, 0.42, 0.1, iron);
        for (let j = 0; j < 9; j++) {
          const h = 0.22 + ((j * 13 + i * 7) % 15) * 0.01;
          box(
            1.06 + j * 0.158,
            0.1 + i * 0.49 + h / 2,
            -4.61,
            0.14,
            h,
            0.26,
            [paper, "#8c4740", "#577670", cream][(i + j) % 4],
          );
        }
      }
      planter(3.08, -4.22, 1.14);
      draw("tube", -2.72, 0.88, -4.54, 0.055, 1.76, 0.055, iron);
      draw("tube", -2.72, 0.05, -4.54, 0.56, 0.09, 0.56, iron);
      draw("tube", -2.72, 1.86, -4.54, 0.67, 0.49, 0.67, paper, 0, 0, true);
    } else if (
      /recording|music (?:studio|room)|rehearsal|sound booth|podcast|arts? cent(?:er|re)/i.test(
        w.setting,
      )
    ) {
      for (let i = -8; i <= 8; i++) {
        box(
          i * 0.47,
          1.88,
          -5.28,
          0.44,
          3.68,
          0.37,
          i % 2 ? "#282636" : "#533e52",
        );
        box(i * 0.47, 1.85, -5.07, 0.045, 3.5, 0.04, "#a46447");
      }
      for (const side of [-1, 1]) {
        const x = side * 2.6;
        box(x, 1, -4.62, 0.91, 2, 0.72, iron);
        for (const y of [0.63, 1.51]) {
          draw(
            "tube",
            x,
            y,
            -4.24,
            0.69,
            0.085,
            0.69,
            "#161727",
            0,
            0,
            false,
            Math.PI / 2,
          );
          draw(
            "tube",
            x,
            y,
            -4.18,
            0.28,
            0.08,
            0.28,
            "#ae8061",
            0,
            0,
            false,
            Math.PI / 2,
          );
        }
      }
      box(0, 0.76, -4.55, 3.8, 0.22, 1.08, timber);
      for (const x of [-1.6, 1.6]) box(x, 0.33, -4.55, 0.12, 0.66, 0.78, iron);
      for (let i = 0; i < 24; i++) {
        const x = i * 0.14 - 1.6;
        box(x, 0.9, -4.59, 0.027, 0.025, 0.68, iron);
        box(
          x,
          0.94,
          -4.68 + 0.2 * Math.sin(i),
          0.092,
          0.06,
          0.09,
          i % 4 ? cream : "#fa6438",
        );
      }
    } else if (
      /school|classroom|library|study|lecture|bookshop/i.test(w.setting)
    ) {
      for (let row = 0; row < 4; row++) {
        const y = 0.17 + row * 0.56;
        box(0, y, -5.21, 9, 0.09, 0.54, timber);
        for (let j = 0; j < 52; j++) {
          const h = 0.26 + 0.17 * (0.5 + 0.5 * Math.sin(j * 5 + row));
          box(
            j * 0.16 - 4.08,
            y + 0.05 + h / 2,
            -5.2,
            0.146,
            h,
            0.37,
            [cream, "#507782", "#aa4b36", "#bf903a", iron][(j + row) % 5],
          );
        }
      }
      for (let x = -4.5; x <= 4.5; x += 1.5)
        box(x, 1.13, -5.19, 0.06, 2.26, 0.57, timber);
    } else if (/office|co-working|coworking|cubicle/i.test(w.setting)) {
      planter(-2.65, -3.93, 1.44);
      planter(3.9, -3.95, 1.08);
    }
    return;
  }
  if (w.biome !== "city" && w.biome !== "suburb" && w.biome !== "village")
    return;
  if (
    region === "local" ||
    /field|farm|paddy|garden|forest|rooftop|roof deck|park\b/i.test(w.setting)
  )
    return;
  const japan = region === "japan",
    ph = region === "philippines";
  for (let i = -2; i <= 2; i++) {
    const x = i * 3.72;
    const wall = (
      ph
        ? ["#71aaa4", "#dc965d", "#e8d6b1"]
        : japan
          ? ["#5c3b36", "#a35f41", "#ddc9a7"]
          : ["#e5cb9c", "#b8a98d", "#e7dac3"]
    )[(i + 3) % 3];
    box(x, 2.82, -7, 3.68, 5.64, 2.5, wall);
    box(x, 1.15, -5.72, 3.38, 2.3, 0.13, iron);
    for (const side of [-1, 1]) {
      const xx = x + side * 0.83;
      for (const y of [1.26, 3.82]) {
        box(
          xx,
          y,
          -5.6,
          1.42,
          1.72,
          0.18,
          night ? paper : "#608498",
          0,
          0,
          night,
        );
        for (const dx of [-0.68, 0, 0.68])
          box(xx + dx, y, -5.48, 0.047, 1.76, 0.08, japan ? timber : iron);
        box(xx, y + 0.18, -5.47, 1.39, 0.046, 0.07, iron);
      }
    }
    if (japan) {
      for (let j = -8; j <= 8; j++)
        box(x + j * 0.208, 3.92, -5.41, 0.046, 2.24, 0.09, timber);
      for (const y of [2.58, 5.63]) {
        box(x, y, -5.34, 3.84, 0.16, 1.02, iron, 0, 0, false, 0.24);
        box(x, y - 0.1, -4.84, 3.83, 0.095, 0.1, timber);
      }
      for (let j = -2; j <= 2; j++) {
        box(
          x + j * 0.51,
          1.97,
          -5.19,
          0.484,
          0.68,
          0.047,
          i % 2 ? "#973332" : "#203853",
        );
        box(x + j * 0.51, 2.04, -5.154, 0.077, 0.19, 0.019, cream);
      }
      for (const side of [-1, 1]) {
        const xx = x + side * 1.49;
        bulb(xx, 1.94, -5.03, "#ff6f3b");
        for (const y of [1.73, 2.15])
          draw("tube", xx, y, -5.03, 0.18, 0.063, 0.18, iron);
      }
    } else {
      const cloth = ph ? "#38908c" : "#b13e36";
      for (let j = -5; j <= 5; j++) {
        const xx = x + j * 0.322,
          c = j % 2 ? cream : cloth;
        box(xx, 2.43, -5.14, 0.32, 0.096, 1.27, c, 0, 0, false, 0.32);
        box(xx, 2.13, -4.55, 0.32, 0.22, 0.074, c);
      }
      box(x, 3.01, -5.32, 3.5, 0.12, 0.89, cream);
      for (let j = -8; j <= 8; j++)
        box(x + j * 0.2, 3.33, -4.94, 0.037, 0.59, 0.039, iron);
      box(x, 3.64, -4.94, 3.44, 0.065, 0.073, iron);
      if (ph) {
        box(x, 0.48, -5.1, 2.83, 0.96, 0.82, wall);
        for (let j = 0; j < 10; j++)
          box(
            x - 1.18 + j * 0.26,
            1.74,
            -5.17,
            0.22,
            0.31,
            0.084,
            ["#f8c636", "#ed624e", "#629fc2"][j % 3],
          );
        for (let j = 0; j < 9; j++)
          draw(
            "tube",
            x - 0.87 + j * 0.21,
            1.13,
            -4.95,
            0.135,
            0.34,
            0.135,
            j % 2 ? "#42705f" : "#bd492d",
          );
      } else {
        box(x, 5.15, -5.57, 3.75, 0.19, 0.44, cream);
        for (const side of [-1, 1])
          box(x + side * 1.68, 1.32, -5.45, 0.17, 2.64, 0.46, cream);
      }
    }
  }
  for (const x of [-3.75, 3.75]) planter(x, -4.2, ph ? 2.06 : 1.16);
}
