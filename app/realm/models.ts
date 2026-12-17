import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { grain } from "./surfaces";
import { matchNoun } from "../../lib/catalog";
import { figure } from "./figure";
import { type Stage, type Prop } from "../../lib/stage";

const dark = "#242638",
  white = "#f9eacf",
  gold = "#ffbd52",
  glass = "#5387a4",
  wood = "#a85e3e",
  red = "#dd4c44";
type Finish =
  | "skin"
  | "hair"
  | "fabric"
  | "metal"
  | "display"
  | "ceramic"
  | "wood"
  | "paint";
export type Toolbox = (
  root: T.Object3D,
  finish?: Finish,
) => {
  box: Primitive;
  ball: Primitive;
  tube: Primitive;
  add: (shape: "torus", ...args: Parameters<Primitive>) => T.Mesh;
};
type Primitive = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  rz?: number,
  rx?: number,
) => T.Mesh;

export function workshop() {
  const geometry = {
    box: new RoundedBoxGeometry(1, 1, 1, 1, 0.06),
    sphere: new T.SphereGeometry(0.5, 12, 8),
    cone: new T.ConeGeometry(0.5, 1, 10),
    cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    torus: new T.TorusGeometry(0.4, 0.1, 6, 16),
    capsule: new T.CapsuleGeometry(0.35, 0.3, 3, 10),
  };
  let seed = 193;
  const weave = grain(() => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296);
  weave.repeat.set(2, 2);
  const materials = new Map<string, T.MeshStandardMaterial>();
  function tools(root: T.Object3D, finish?: Finish) {
    function add(
      shape: keyof typeof geometry,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      c: string,
      rz = 0,
      rx = 0,
    ) {
      const surface =
        finish ??
        (c === gold || c === "#bbc2cd"
          ? "metal"
          : c === glass
            ? "display"
            : c === wood
              ? "wood"
              : "paint");
      const key = surface + c + (shape === "cone" ? "-flat" : "");
      let mat = materials.get(key);
      if (!mat) {
        mat = new T.MeshStandardMaterial({
          color: c,
          roughness: {
            skin: 0.62,
            hair: 0.52,
            fabric: 0.94,
            metal: 0.27,
            display: 0.14,
            ceramic: 0.22,
            wood: 0.55,
            paint: 0.42,
          }[surface],
          metalness:
            surface === "metal" ? 0.66 : surface === "paint" ? 0.12 : 0,
          emissive: surface === "display" ? c : "#000000",
          emissiveIntensity: surface === "display" ? 0.36 : 0,
          bumpMap: surface === "wood" || surface === "fabric" ? weave : null,
          bumpScale: surface === "wood" ? 0.002 : 0.0006,
          flatShading: shape === "cone",
        });
        materials.set(key, mat);
      }
      const mesh = new T.Mesh(geometry[shape], mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, 0, rz);
      mesh.scale.set(w, h, d);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    }
    return {
      add,
      box: add.bind(null, "box"),
      ball: add.bind(null, "sphere"),
      tube: add.bind(null, "cylinder"),
    };
  }
  function model(p: Prop, stage: Stage) {
    const root = new T.Group(),
      { add, box, ball, tube } = tools(
        root,
        /\b(mug|cup)\b/i.test(p.noun) ? "ceramic" : undefined,
      );
    const { model: m, label: needsLabel } = matchNoun(
      p.noun,
      p.category,
      p.catalog,
    );
    let hinge: T.Group | undefined;
    const custom = stage.prefabs.find((f) => f.id === p.id);
    const named: Record<string, string> = {
      black: "#1e2130",
      white,
      red,
      green: "#36996c",
      blue: "#326ccc",
      silver: "#bbc2cd",
      yellow: gold,
      gold,
      brown: wood,
    };
    const tint =
      p.color ??
      Object.entries(named).find(([key]) =>
        p.noun.toLowerCase().includes(key),
      )?.[1];
    const c = tint ?? "#298c99";
    const sides = [-1, 1];
    function cross() {
      box(0, 0.62, 0.515, 0.33, 0.09, 0.04, red);
      box(0, 0.62, 0.515, 0.09, 0.32, 0.04, red);
    }
    if (custom?.parts.length && m === "unknown")
      for (const part of custom.parts) {
        const [x, y, z] = part.position,
          [w, h, d] = part.size;
        if (part.shape === "torus" && h < d && h < w)
          add("torus", x, y, z, w, d, h, part.color, 0, Math.PI / 2);
        else add(part.shape, x, y, z, w, h, d, part.color);
      }
    else
      switch (m) {
        case "piano": {
          // Cabinet, recessed keyboard, music rack, brass hardware and pedals.
          const finish =
            tint ?? (/walnut|oak|wood/i.test(p.noun) ? wood : "#262231");
          box(0, 0.59, -0.125, 1.56, 1.18, 0.4, finish);
          box(0, 1.19, -0.125, 1.61, 0.06, 0.45, finish);
          box(0, 1.145, 0.09, 1.51, 0.012, 0.014, gold);
          box(0, 0.71, 0.21, 1.56, 0.105, 0.39, finish);
          box(0, 0.91, 0.104, 0.79, 0.26, 0.04, wood);
          for (const side of sides) {
            box(0.74 * side, 0.395, 0.25, 0.09, 0.79, 0.12, finish);
            box(0.74 * side, 0.044, 0.06, 0.12, 0.088, 0.58, finish);
            box(
              0.17 * side,
              0.945,
              0.14,
              0.32,
              0.21,
              0.012,
              white,
              side * 0.04,
            );
            for (let i = 0; i < 4; i++)
              box(
                0.17 * side,
                0.91 + i * 0.024,
                0.149,
                0.24,
                0.008,
                0.005,
                dark,
              );
          }
          for (let k = 0; k < 35; k++) {
            const x = (k - 17) * 0.039;
            box(x, 0.774, 0.25, 0.037, 0.041, 0.275, white);
            if (![2, 6].includes(k % 7))
              box(x + 0.0195, 0.811, 0.21, 0.023, 0.046, 0.177, "#14131b");
          }
          for (let k = -1; k <= 1; k++)
            box(k * 0.075, 0.069, 0.164, 0.042, 0.034, 0.18, gold);
          break;
        }
        case "telescope":
          for (const side of sides)
            tube(side * 0.24, 0.59, 0, 0.06, 1.28, 0.06, wood, side * 0.39);
          tube(0, 0.59, -0.24, 0.06, 1.28, 0.06, wood, 0, 0.39);
          tube(0, 1.23, 0, 0.115, 0.27, 0.115, dark);
          ball(0, 1.18, 0, 0.22, 0.22, 0.22, dark);
          tube(0, 1.38, 0, 0.23, 1.12, 0.23, gold, -1.08);
          tube(0.48, 1.64, 0, 0.285, 0.11, 0.285, dark, -1.08);
          tube(0.54, 1.67, 0, 0.23, 0.025, 0.23, glass, -1.08);
          tube(-0.52, 1.1, 0, 0.09, 0.18, 0.09, dark, -1.08);
          break;
        case "easel":
          for (const side of sides)
            box(side * 0.22, 0.82, 0, 0.06, 1.7, 0.07, wood, side * 0.21);
          box(0, 0.75, -0.26, 0.06, 1.57, 0.06, wood, 0, 0.34);
          box(0, 0.57, 0.08, 0.96, 0.065, 0.24, wood);
          box(0, 1.04, 0.09, 0.87, 0.88, 0.06, white);
          box(0, 1.16, 0.126, 0.78, 0.55, 0.018, "#83b4cb");
          ball(0.19, 1.26, 0.144, 0.18, 0.18, 0.02, gold);
          box(0, 0.81, 0.14, 0.78, 0.34, 0.026, "#448267");
          break;
        case "sewing_machine":
          box(0, 0.04, 0, 0.59, 0.08, 0.31, white);
          box(0.2, 0.22, 0, 0.15, 0.34, 0.22, c);
          box(0, 0.35, 0, 0.55, 0.14, 0.21, white);
          box(-0.21, 0.27, 0, 0.13, 0.17, 0.19, c);
          tube(-0.21, 0.14, 0, 0.012, 0.13, 0.012, dark);
          tube(0.14, 0.45, 0, 0.063, 0.08, 0.063, red);
          tube(0.295, 0.33, 0, 0.095, 0.06, 0.095, dark, Math.PI / 2);
          break;
        case "pottery_wheel":
          tube(0, 0.31, 0, 0.52, 0.62, 0.52, c);
          tube(0, 0.635, 0, 0.72, 0.07, 0.72, dark);
          tube(0, 0.684, 0, 0.58, 0.038, 0.58, white);
          ball(0, 0.792, 0, 0.29, 0.23, 0.29, "#ae6143");
          add("torus", 0, 0.9, 0, 0.19, 0.19, 0.12, wood, 0, Math.PI / 2);
          break;
        case "unknown": {
          // A missing recipe gets a visible, labelled stand-in. Generated
          // prefabs above always take precedence over these coarse shapes.
          if (/vase|jar|jug|pot|urn|vessel/i.test(p.noun)) {
            ball(0, 0.42, 0, 0.8, 0.84, 0.8, c);
            tube(0, 0.82, 0, 0.36, 0.37, 0.36, c);
            add("torus", 0, 1, 0, 0.43, 0.43, 0.18, gold, 0, Math.PI / 2);
          } else if (
            /device|machine|console|printer|radio|meter/i.test(p.noun)
          ) {
            box(0, 0.37, 0, 1, 0.74, 0.58, c);
            box(-0.11, 0.46, 0.296, 0.6, 0.39, 0.028, glass);
            for (const y of [0.26, 0.48])
              ball(0.32, y, 0.31, 0.11, 0.11, 0.06, gold);
          } else {
            box(0, 0.07, 0, 0.91, 0.14, 0.91, wood);
            add("cone", 0, 0.38, 0, 0.82, 0.51, 0.82, c);
            ball(0, 0.73, 0, 0.46, 0.46, 0.46, gold);
          }
          break;
        }
        case "car":
        case "car_suv":
        case "truck": {
          const truck = m === "truck",
            suv = m === "car_suv";
          box(0, 0.36, 0, 1, 0.37, 0.92, c);
          box(-0.08, 0.7, 0, suv ? 0.76 : 0.61, 0.38, 0.84, glass);
          box(-0.08, 0.91, 0, suv ? 0.8 : 0.63, 0.08, 0.9, c);
          for (const x of [-0.37, -0.12, 0.13, suv ? 0.29 : 0.22])
            box(x, 0.71, 0, 0.025, 0.41, 0.86, c);
          if (!truck) {
            hinge = new T.Group();
            root.add(hinge);
            hinge.position.set(0.14, 0.53, 0.48);
            const door = tools(hinge);
            door.box(-0.13, -0.12, 0, 0.26, 0.28, 0.035, c);
            door.box(-0.13, 0.15, 0, 0.245, 0.26, 0.03, glass);
            door.box(-0.21, -0.05, 0.03, 0.05, 0.02, 0.02, white);
          }
          if (truck) box(-0.22, 0.75, 0, 0.55, 0.66, 0.96, white);
          for (const i of sides) {
            box(0, 0.28, i * 0.465, 0.94, 0.06, 0.03, dark);
            box(0.51, 0.4, i * 0.32, 0.02, 0.1, 0.18, white);
            box(-0.51, 0.4, i * 0.32, 0.02, 0.13, 0.14, red);
            if (suv) box(-0.1, 0.98, i * 0.32, 0.64, 0.06, 0.05, dark);
            for (const j of sides) {
              tube(
                i * 0.32,
                0.21,
                j * 0.46,
                0.185,
                0.14,
                0.42,
                dark,
                0,
                Math.PI / 2,
              );
              tube(
                i * 0.32,
                0.21,
                j * 0.54,
                0.1,
                0.02,
                0.24,
                "#a6b3c3",
                0,
                Math.PI / 2,
              );
            }
          }
          box(0.51, 0.33, 0, 0.02, 0.16, 0.36, dark);
          break;
        }
        case "bike":
          for (const i of sides) {
            add("torus", i * 0.34, 0.28, 0, 0.36, 0.55, 0.5, dark);
            box(i * 0.22, 0.48, 0, 0.05, 0.66, 0.13, c, -0.48 * i);
          }
          box(0, 0.5, 0, 0.45, 0.08, 0.15, c);
          box(0.32, 0.82, 0, 0.06, 0.08, 0.95, dark);
          break;
        case "boat":
          box(0, 0.24, 0, 1, 0.32, 0.94, c);
          box(0, 0.43, 0, 1.04, 0.08, 1, white);
          box(-0.12, 0.61, 0, 0.44, 0.32, 0.76, glass);
          box(-0.12, 0.81, 0, 0.51, 0.07, 0.82, white);
          tube(-0.22, 1, 0, 0.018, 0.45, 0.04, dark);
          box(-0.15, 1.15, 0, 0.14, 0.14, 0.03, red);
          break;
        case "jet":
          ball(0, 0.42, 0, 1, 0.48, 0.21, white);
          box(-0.08, 0.45, 0, 0.21, 0.09, 1, c);
          box(-0.39, 0.74, 0, 0.14, 0.54, 0.04, c, 0.3);
          for (let i = 0; i < 7; i++)
            ball(i * 0.07 - 0.1, 0.5, 0.093, 0.032, 0.1, 0.04, glass);
          break;
        case "rocket":
          tube(0, 0.48, 0, 0.62, 0.7, 0.62, white);
          add("cone", 0, 0.94, 0, 0.62, 0.26, 0.62, c);
          ball(0, 0.61, 0.28, 0.3, 0.11, 0.1, glass);
          for (const i of sides)
            box(i * 0.34, 0.18, 0, 0.13, 0.34, 0.2, red, i * 0.3);
          break;
        case "coral":
          for (let i = -3; i <= 3; i++) {
            const h = 0.5 + 0.36 * Math.cos(i * 4);
            add(
              "capsule",
              i * 0.13,
              h / 2,
              Math.sin(i) * 0.22,
              0.15,
              h,
              0.19,
              i % 2 ? c : "#ff7967",
              -i * 0.16,
            );
            ball(i * 0.13, h * 0.7, 0.21, 0.19, 0.31, 0.18, gold);
          }
          break;
        case "rock":
          ball(0, 0.4, 0, 1, 0.8, 1, "#777487");
          ball(0.33, 0.2, 0.35, 0.44, 0.52, 0.5, "#91899e");
          break;
        case "plant":
        case "palm":
        case "tree":
          tube(0, 0.34, 0, 0.13, 0.68, 0.13, wood);
          if (m === "plant") tube(0, 0.2, 0, 0.7, 0.4, 0.7, c);
          for (let i = -2; i <= 2; i++)
            ball(
              i * 0.16,
              0.74 + Math.cos(i) * 0.12,
              Math.sin(i) * 0.18,
              0.37,
              m === "palm" ? 0.2 : 0.53,
              0.55,
              i % 2 ? "#44995c" : "#76b75c",
              i * 0.32,
            );
          break;
        case "dog":
          box(0, 0.51, 0, 0.76, 0.4, 0.62, wood);
          ball(0.35, 0.79, 0, 0.45, 0.43, 0.86, wood);
          ball(0.56, 0.79, 0, 0.14, 0.13, 0.48, dark);
          for (const i of sides) {
            box(0.3, 0.9, i * 0.37, 0.14, 0.31, 0.14, dark);
            for (const j of sides)
              box(i * 0.25, 0.21, j * 0.21, 0.12, 0.4, 0.17, wood);
          }
          break;
        case "fish":
          ball(0, 0.5, 0, 0.8, 0.6, 0.7, c);
          add("cone", -0.42, 0.5, 0, 0.7, 0.34, 0.6, gold, -1.57);
          ball(0.23, 0.58, 0.3, 0.07, 0.11, 0.21, dark);
          break;
        case "tent":
          add("cone", 0, 0.5, 0, 1, 1, 1, c);
          box(0, 0.21, 0.38, 0.26, 0.42, 0.08, dark);
          break;
        case "stall":
        case "shop":
        case "hospital":
        case "tower":
        case "house": {
          const stall = m === "stall";
          box(
            0,
            stall ? 0.19 : 0.45,
            0,
            1,
            stall ? 0.38 : 0.9,
            0.85,
            stall ? wood : c,
          );
          for (const i of sides) box(i * 0.43, 0.5, 0.39, 0.05, 1, 0.06, white);
          if (stall || m === "shop") {
            for (let i = 0; i < 9; i++) {
              box(i * 0.12 - 0.48, 0.94, 0, 0.12, 0.14, 1, i % 2 ? red : white);
              ball(
                i * 0.1 - 0.4,
                0.42,
                0.31,
                0.1,
                0.1,
                0.18,
                i % 2 ? gold : red,
              );
            }
          } else box(0, 0.96, 0, 1.1, 0.1, 1, dark);
          if (!stall) {
            for (let i = 0; i < (m === "tower" ? 5 : 2); i++)
              for (const j of sides)
                box(
                  j * 0.29,
                  0.2 + i * (m === "tower" ? 0.15 : 0.42),
                  0.44,
                  0.19,
                  0.12,
                  0.04,
                  i % 2 ? gold : glass,
                );
            box(0, 0.18, 0.45, 0.21, 0.36, 0.05, dark);
          }
          if (m === "hospital") cross();
          break;
        }
        case "display_stand":
          box(0, 0.05, 0, 0.98, 0.1, 0.57, dark);
          box(0, 0.48, 0, 0.24, 0.84, 0.22, wood);
          box(0, 0.895, 0, 1.25, 0.09, 0.6, wood);
          break;
        case "table":
        case "bed":
        case "bench":
        case "chair": {
          const seat = m === "chair" || m === "bench";
          const h = seat ? 0.44 : m === "bed" ? 0.55 : 0.95;
          for (const i of sides)
            for (const j of sides)
              box(i * 0.41, h / 2, j * 0.39, 0.08, h, 0.1, dark);
          box(0, h, 0, 1, 0.12, 1, wood);
          if (seat) box(0, 0.74, -0.44, 1, 0.52, 0.12, c);
          if (m === "bed") {
            box(0, 0.74, 0, 1, 0.22, 1, white);
            box(-0.36, 0.91, 0, 0.22, 0.17, 0.8, c);
          }
          break;
        }
        case "monitor":
        case "phone":
        case "laptop":
          box(0, 0.54, -0.35, 1, 0.9, 0.1, dark);
          box(0, 0.54, -0.29, 0.91, 0.79, 0.03, glass);
          for (let i = 0; i < 4; i++)
            box(
              -0.13,
              0.77 - i * 0.14,
              -0.26,
              i % 2 ? 0.36 : 0.52,
              0.033,
              0.02,
              white,
            );
          if (m === "monitor") {
            box(0, 0.1, -0.1, 0.09, 0.2, 0.58, dark);
            box(0, 0.03, 0, 0.46, 0.06, 1, dark);
          } else if (m === "laptop") {
            box(0, 0.055, 0.09, 1, 0.09, 1, "#566172");
            box(0, 0.101, 0, 0.88, 0.014, 0.43, dark);
            for (let i = 0; i < 4; i++)
              box(0, 0.11, -0.15 + i * 0.1, 0.83, 0.01, 0.019, "#707e8a");
            box(0, 0.103, 0.39, 0.34, 0.012, 0.22, "#9eacb5");
            box(0, 0.54, -0.409, 0.12, 0.1, 0.02, "#a6b8cc");
          }
          break;
        case "camera":
          box(0, 0.45, 0, 1, 0.68, 0.52, dark);
          tube(0.1, 0.45, 0.39, 0.48, 0.48, 0.61, glass, 0, 1.57);
          box(-0.22, 0.81, 0, 0.27, 0.15, 0.3, white);
          break;
        case "microscope":
          box(0, 0.08, 0, 1, 0.16, 0.8, dark);
          box(-0.3, 0.4, 0, 0.19, 0.7, 0.3, white);
          box(0.05, 0.72, 0, 0.22, 0.53, 0.32, dark, -0.62);
          box(0.04, 0.34, 0, 0.7, 0.08, 0.6, c);
          break;
        case "flask":
          tube(0, 0.28, 0, 0.9, 0.56, 0.9, c);
          tube(0, 0.72, 0, 0.4, 0.4, 0.4, white);
          tube(0, 0.95, 0, 0.53, 0.1, 0.53, dark);
          break;
        case "stethoscope":
          for (const side of sides) {
            tube(
              side * 0.18,
              0.8,
              0,
              0.046,
              0.42,
              0.046,
              "#b5c9c9",
              -side * 0.68,
            );
            ball(side * 0.31, 0.96, 0, 0.1, 0.1, 0.12, dark);
          }
          tube(0, 0.44, 0, 0.085, 0.52, 0.085, "#233440");
          add("torus", 0.16, 0.18, 0, 0.42, 0.4, 0.4, "#233440");
          tube(0.33, 0.37, 0.04, 0.24, 0.09, 0.24, "#c6d1da", 0, 1.57);
          tube(0.33, 0.37, 0.1, 0.17, 0.04, 0.17, dark, 0, 1.57);
          break;
        case "engine":
          box(0, 0.45, 0, 0.82, 0.52, 0.76, "#47515b");
          box(0, 0.8, 0, 0.96, 0.22, 0.84, c);
          for (const i of sides) box(i * 0.35, 0.13, 0, 0.18, 0.25, 0.95, dark);
          for (let i = 0; i < 4; i++)
            tube(i * 0.18 - 0.28, 0.6, 0.38, 0.12, 0.46, 0.12, "#bec3c4");
          tube(0, 0.37, 0.49, 0.38, 0.13, 0.38, dark, 0, 1.57);
          tube(0, 0.37, 0.57, 0.18, 0.08, 0.18, "#b2bec5", 0, 1.57);
          break;
        case "kit":
        case "case":
          box(0, 0.45, 0, 1, 0.8, 1, m === "kit" ? white : c);
          box(0, 1, 0, 0.43, 0.07, 0.22, dark);
          for (const i of sides) {
            box(i * 0.18, 0.91, 0, 0.07, 0.17, 0.22, dark);
            box(i * 0.32, 0.75, 0.51, 0.11, 0.15, 0.06, gold);
            if (m === "case")
              box(i * 0.32, 0.38, 0.51, 0.075, 0.66, 0.04, dark);
          }
          if (m === "kit") cross();
          break;
        case "book":
        case "letter":
          box(0, 0.5, 0, 1, 1, 1, white);
          if (m === "book") {
            box(0, 0.5, -0.54, 1.05, 1.04, 0.08, c);
            box(-0.491, 0.5, 0, 0.086, 1.04, 1.13, c);
            hinge = new T.Group();
            root.add(hinge);
            hinge.position.set(-0.47, 0.5, 0.55);
            const cover = tools(hinge);
            cover.box(0.485, 0, 0, 1.02, 1.04, 0.078, c);
            cover.box(0.48, 0.18, 0.05, 0.61, 0.29, 0.034, white);
            for (const y of [0.13, 0.22])
              cover.box(0.48, y, 0.075, 0.42, 0.03, 0.017, dark);
            cover.box(0.83, 0, 0.053, 0.05, 1.04, 0.048, gold);
          }
          box(-0.43, 0.5, 0.5, 0.09, 1, 0.1, wood);
          if (/sheet music|music score/i.test(p.noun)) {
            for (let i = 0; i < 5; i++)
              box(0, 0.37 + i * 0.068, 0.514, 0.84, 0.012, 0.02, dark);
            for (const x of [-0.25, 0, 0.25]) {
              ball(x, 0.47 + x * 0.3, 0.54, 0.095, 0.08, 0.02, dark);
              box(x + 0.04, 0.56 + x * 0.3, 0.54, 0.018, 0.19, 0.018, dark);
            }
            break;
          }
          for (let i = 0; i < 3; i++)
            box(0.04, 0.7 - i * 0.1, 0.51, 0.57, 0.04, 0.02, dark);
          break;
        case "compass":
          tube(0, 0.5, 0, 1, 0.18, 1, gold, 0, 1.57);
          tube(0, 0.5, 0.1, 0.84, 0.04, 0.84, white, 0, 1.57);
          box(0.06, 0.66, 0.14, 0.08, 0.36, 0.04, red, -0.34);
          box(-0.06, 0.34, 0.14, 0.08, 0.36, 0.04, dark, -0.34);
          add("torus", 0, 1.06, 0, 0.26, 0.26, 0.32, gold);
          break;
        case "key":
          add("torus", 0, 0.84, 0, 0.46, 0.46, 0.55, gold);
          box(0, 0.35, 0, 0.09, 0.7, 0.09, gold);
          for (const i of [0.05, 0.2]) box(0.08, i, 0, 0.16, 0.09, 0.1, gold);
          break;
        case "medal":
          for (const i of sides)
            box(i * 0.18, 0.73, 0, 0.18, 0.6, 0.35, red, -i * 0.46);
          tube(0, 0.32, 0, 0.92, 0.8, 0.65, c, 0, 1.57);
          break;
        case "trophy":
          tube(0, 0.12, 0, 0.78, 0.24, 0.78, dark);
          tube(0, 0.4, 0, 0.17, 0.44, 0.17, gold);
          ball(0, 0.76, 0, 1, 0.57, 1, gold);
          break;
        case "ball":
          ball(0, 0.5, 0, 1, 1, 1, "#ec7539");
          for (const i of sides)
            add("torus", 0, 0.5, 0, 1.04, 1.04, 0.22, dark, 0, i * 0.8);
          break;
        case "hoop":
          box(0, 0.5, -0.38, 0.09, 1, 0.1, dark);
          box(0, 0.88, -0.34, 1, 0.26, 0.1, white);
          add("torus", 0, 0.79, 0.08, 0.55, 0.8, 0.38, red, 0, 1.57);
          break;
        case "hammer":
          box(0, 0.43, 0, 0.19, 0.86, 0.48, wood);
          box(0, 0.9, 0, 1, 0.24, 1, dark);
          break;
        case "pick":
          ball(0, 0.72, 0, 1, 0.56, 0.95, c);
          add("cone", 0, 0.35, 0, 1, 0.8, 0.95, c, Math.PI);
          break;
        case "microphone":
          tube(0, 0.35, 0, 0.46, 0.7, 0.46, dark);
          ball(0, 0.81, 0, 1, 0.39, 1, "#bec9ce");
          tube(0, 0.64, 0, 0.78, 0.06, 0.78, c);
          break;
        case "amp":
          box(0, 0.5, 0, 1, 1, 0.9, dark);
          tube(0, 0.45, 0.5, 0.68, 0.16, 0.68, "#474454", 0, Math.PI / 2);
          for (const x of [-0.3, -0.1, 0.1, 0.3])
            ball(x, 0.88, 0.49, 0.08, 0.08, 0.14, gold);
          break;
        case "mug":
          tube(0, 0.5, 0, 0.78, 1, 0.86, c);
          add("torus", 0, 1, 0, 0.85, 0.94, 0.33, white, 0, Math.PI / 2);
          tube(0, 0.054, 0, 0.71, 0.108, 0.78, c);
          add("torus", 0.4, 0.52, 0, 0.46, 0.6, 0.46, c);
          tube(0, 1, 0, 0.69, 0.02, 0.76, wood);
          break;
        case "guitar":
          ball(0, 0.2, 0, 1, 0.38, 0.93, wood);
          ball(0, 0.37, 0, 0.77, 0.284, 0.88, wood);
          box(0, 0.652, 0, 0.15, 0.607, 0.32, "#492c22");
          box(0, 0.947, 0, 0.194, 0.132, 0.42, wood);
          ball(0, 0.307, 0.437, 0.316, 0.12, 0.09, "#321d1d");
          box(0, 0.16, 0.46, 0.39, 0.032, 0.064, dark);
          for (let fret = 0; fret < 10; fret++)
            box(0, 0.46 + fret * 0.043, 0.166, 0.16, 0.006, 0.045, white);
          for (const side of sides)
            for (let i = 0; i < 3; i++) {
              box(side * 0.119, 0.91 + i * 0.035, 0, 0.064, 0.015, 0.22, gold);
              box(
                side * (0.012 + i * 0.025),
                0.53,
                0.351,
                0.008,
                0.75,
                0.019,
                white,
                0,
                -0.36,
              );
            }
          break;
        case "sign":
          box(0, 0.4, 0, 0.07, 0.8, 0.41, dark);
          box(0, 0.76, 0, 1, 0.47, 1, c);
          break;
        case "lamp":
          tube(0, 0.5, 0, 0.06, 1, 0.06, dark);
          tube(0, 0.9, 0, 0.4, 0.25, 0.4, gold);
          break;
        case "shelf":
          for (const i of sides) box(i * 0.47, 0.5, 0, 0.06, 1, 0.4, wood);
          for (const i of [0, 1, 2, 3]) box(0, i / 3, 0, 1, 0.04, 0.4, wood);
          break;
        case "rows":
          box(0, 0.03, 0, 3.5, 0.06, 2.3, "#593622");
          for (let i = -2; i <= 2; i++) {
            const x = i * 0.68;
            box(x, 0.11, 0, 0.52, 0.17, 2.26, i % 2 ? "#884931" : "#945638");
            for (let j = -2; j <= 2; j++) {
              const z = j * 0.44;
              for (const side of sides)
                ball(
                  x + 0.077 * side,
                  0.29,
                  z,
                  0.15,
                  0.32,
                  0.19,
                  (i + j) % 2 ? "#6fa62e" : "#4f922b",
                  -0.75 * side,
                );
              ball(x, 0.34, z, 0.13, 0.34, 0.13, "#a6c843");
            }
          }
          break;
        case "produce":
          box(0, 0.06, 0, 0.75, 0.12, 0.45, wood);
          for (let i = -2; i <= 2; i++)
            for (let j = -1; j <= 1; j++)
              ball(
                i * 0.144,
                0.17,
                j * 0.14,
                0.15,
                0.17,
                0.15,
                i < 0 ? red : i === 0 ? "#efa12a" : "#73ac42",
              );
          break;
        case "seeds":
          ball(0, 0.27, 0, 0.47, 0.56, 0.42, "#dbb579");
          tube(0, 0.49, 0, 0.15, 0.08, 0.15, wood);
          add("cone", 0, 0.565, 0, 0.21, 0.12, 0.21, "#e3c790", Math.PI);
          box(0, 0.27, 0.201, 0.23, 0.21, 0.025, white);
          for (const i of sides)
            ball(
              i * 0.036,
              0.28,
              0.222,
              0.059,
              0.128,
              0.024,
              "#4e8439",
              -0.55 * i,
            );
          break;
        case "rake":
          tube(0, 0.77, 0, 0.046, 1.39, 0.046, "#cc925a");
          box(0, 0.115, 0, 0.48, 0.05, 0.07, dark);
          for (let i = -3; i <= 3; i++)
            box(i * 0.071, 0.055, 0.034, 0.023, 0.115, 0.028, dark, 0, -0.55);
          break;
        case "irrigation":
          tube(0, 0.06, 0, 0.12, 2.4, 0.12, "#48697e", Math.PI / 2);
          for (const i of [-1, 0, 1]) {
            tube(i, 0.132, 0, 0.08, 0.21, 0.08, glass);
            tube(i, 0.23, 0, 0.15, 0.04, 0.15, gold);
          }
          break;
        case "whiteboard":
          box(0, 1.23, 0, 2.2, 1.18, 0.08, dark);
          box(0, 1.23, 0.046, 2.12, 1.1, 0.03, "#eaf5f5");
          for (const i of sides) {
            box(i * 0.92, 0.4, 0, 0.05, 0.8, 0.06, dark);
            box(i * 0.92, 0.04, 0, 0.1, 0.08, 0.58, dark);
            for (let j = 0; j < 4; j++)
              box(
                i * 0.5,
                1.55 - 0.19 * j,
                0.07,
                0.67 - 0.07 * j,
                0.03,
                0.012,
                i < 0 ? glass : red,
              );
          }
          break;
        case "classroom":
          for (const i of sides) {
            box(i * 0.52, 0.74, 0, 0.89, 0.08, 0.53, wood);
            box(i * 0.52, 0.43, -0.59, 0.53, 0.08, 0.43, c);
            box(i * 0.52, 0.69, -0.78, 0.53, 0.52, 0.06, c);
            for (const j of sides) {
              box(i * 0.52 + j * 0.35, 0.35, 0, 0.06, 0.7, 0.42, dark);
              box(i * 0.52 + j * 0.21, 0.21, -0.59, 0.05, 0.42, 0.34, dark);
            }
          }
          break;
        case "hospital_bed":
          box(0, 0.57, 0, 2, 0.18, 1, white);
          box(0.21, 0.72, 0, 1.51, 0.16, 1, "#76b6cf");
          ball(-0.71, 0.74, 0, 0.48, 0.21, 0.82, white);
          for (const i of sides) {
            box(i, 0.78, 0, 0.09, 0.68, 1, glass);
            for (const j of sides)
              tube(0.88 * i, 0.25, j * 0.4, 0.09, 0.5, 0.09, dark);
          }
          break;
        case "music_stand":
          tube(0, 0.025, 0, 0.45, 0.05, 0.45, dark);
          tube(0, 0.56, 0, 0.036, 1.1, 0.036, dark);
          box(0, 1.14, 0, 0.65, 0.4, 0.032, dark, 0, -0.22);
          box(0, 0.95, 0.075, 0.65, 0.03, 0.1, dark);
          if (/sheet|score|paper/i.test(p.state ?? "")) {
            for (const side of sides) {
              box(0.14 * side, 1.14, 0.025, 0.26, 0.35, 0.012, white, 0, -0.22);
              for (let i = -3; i <= 3; i++)
                box(
                  0.14 * side,
                  1.14 + i * 0.035,
                  0.034 - i * 0.008,
                  0.2,
                  0.006,
                  0.006,
                  dark,
                );
            }
          }
          break;
        case "mic_stand":
          tube(0, 0.04, 0, 0.48, 0.08, 0.48, dark);
          tube(0, 0.76, 0, 0.036, 1.48, 0.036, dark);
          tube(0, 1.5, 0, 0.08, 0.31, 0.08, dark, 0, 1.3);
          ball(0, 1.55, 0.15, 0.14, 0.14, 0.14, white);
          break;
        case "workbench":
          box(0, 0.9, 0, 2, 0.08, 0.88, wood);
          for (const i of sides) {
            box(i * 0.82, 0.43, 0, 0.18, 0.86, 0.74, dark);
            box(0, 0.32 + i * 0.14, 0, 1.45, 0.25, 0.72, wood);
            box(0, 0.32 + i * 0.14, 0.38, 0.35, 0.05, 0.04, gold);
          }
          break;
        case "platform":
          box(0, 0.16, 0, 3.6, 0.32, 1.7, dark);
          for (let i = -3; i <= 3; i++)
            box(i * 0.48, 0.19, 0.86, 0.28, 0.07, 0.02, gold);
          break;
        case "crate":
          box(0, 0.5, 0, 1, 1, 1, wood);
          for (const i of sides) box(i * 0.36, 0.5, 0, 0.1, 1.04, 1.04, c);
      }
    return { root, needsLabel: needsLabel && !custom?.parts.length, hinge };
  }
  return {
    model,
    person: figure.bind(null, tools),
    dispose() {
      Object.values(geometry).forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      weave.dispose();
    },
  };
}
