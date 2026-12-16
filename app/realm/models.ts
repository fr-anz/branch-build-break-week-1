import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { matchNoun } from "../../lib/catalog";
import { grip, type Stage, type Prop } from "../../lib/stage";

const dark = "#242638",
  white = "#f9eacf",
  gold = "#ffbd52",
  glass = "#5387a4",
  wood = "#a85e3e",
  red = "#dd4c44";
export function workshop() {
  const geometry = {
    box: new RoundedBoxGeometry(1, 1, 1, 1, 0.06),
    sphere: new T.SphereGeometry(0.5, 12, 8),
    cone: new T.ConeGeometry(0.5, 1, 10),
    cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    torus: new T.TorusGeometry(0.4, 0.1, 6, 16),
    capsule: new T.CapsuleGeometry(0.35, 0.3, 3, 10),
  };
  const materials = new Map<string, T.MeshStandardMaterial>();
  function tools(root: T.Group) {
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
      let mat = materials.get(c);
      if (!mat) {
        mat = new T.MeshStandardMaterial({
          color: c,
          roughness: 0.72,
          flatShading: true,
        });
        materials.set(c, mat);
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
      { add, box, ball, tube } = tools(root);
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
    const c =
      p.color ??
      Object.entries(named).find(([key]) =>
        p.noun.toLowerCase().includes(key),
      )?.[1] ??
      "#298c99";
    const sides = [-1, 1];
    function cross() {
      box(0, 0.62, 0.515, 0.33, 0.09, 0.04, red);
      box(0, 0.62, 0.515, 0.09, 0.32, 0.04, red);
    }
    if (custom?.parts.length && m === "unknown")
      for (const part of custom.parts) {
        const [x, y, z] = part.position,
          [w, h, d] = part.size;
        add(part.shape, x, y, z, w, h, d, part.color);
      }
    else
      switch (m) {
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
          if (m !== "phone")
            box(0, 0.06, 0, m === "monitor" ? 0.5 : 1, 0.1, 1, dark);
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
          box(0, 0.9, 0, 0.48, 0.22, 0.36, dark);
          if (m === "kit") cross();
          break;
        case "book":
        case "letter":
          box(0, 0.5, 0, 1, 1, 1, m === "book" ? c : white);
          if (m === "book") {
            hinge = new T.Group();
            root.add(hinge);
            hinge.position.set(-0.47, 0.5, 0.55);
            tools(hinge).box(0.46, 0, 0, 0.95, 0.98, 0.07, c);
          }
          box(-0.43, 0.5, 0.5, 0.09, 1, 0.1, wood);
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
          add("torus", 0.4, 0.52, 0, 0.46, 0.6, 0.46, c);
          tube(0, 1, 0, 0.69, 0.02, 0.76, wood);
          break;
        case "guitar":
          ball(0, 0.22, 0, 1, 0.44, 1, wood);
          box(0, 0.64, 0, 0.18, 0.75, 0.45, dark);
          ball(0, 0.27, 0.5, 0.36, 0.13, 0.1, dark);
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
  function person(a: Stage["actors"][number]) {
    const root = new T.Group(),
      body = new T.Group();
    root.add(body);
    const { box, ball, tube } = tools(body);
    const { hair, skin, outfit, accessory, build } = a.appearance;
    const pose = a.action,
      sitting = pose === "sit",
      low = pose === "slump" || a.mood === "sad";
    const broad = /broad|athletic|stocky/.test(build) ? 1.2 : 1;
    box(0, 1.08, 0, 0.49 * broad, 0.62, 0.31, outfit);
    box(0, 1.28, 0.16, 0.09, 0.2, 0.03, white);
    tube(0, 1.42, 0, 0.19, 0.23, 0.19, skin);
    ball(0, 1.65, 0, 0.49, 0.53, 0.46, skin);
    ball(0, 1.81, -0.035, 0.53, 0.31, 0.5, hair);
    ball(0, 1.67, -0.13, 0.51, 0.4, 0.29, hair);
    box(0, 1.55, 0.215, 0.09, 0.018, 0.014, "#70393a");
    if (/cap|hat|helmet/i.test(accessory)) {
      ball(0, 1.87, 0, 0.58, 0.29, 0.55, outfit);
      box(0, 1.83, 0.23, 0.53, 0.05, 0.25, outfit);
    } else if (/bag|satchel|pack/i.test(accessory)) {
      box(0, 1.12, 0.176, 0.075, 0.74, 0.04, wood, -0.61);
      box(0.25, 0.88, 0, 0.22, 0.31, 0.44, wood);
    } else if (accessory && !/glasses|goggles/i.test(accessory)) {
      box(-0.14, 1.22, 0.16, 0.1, 0.14, 0.025, gold);
    }
    const sides = [-1, 1];
    const arms: T.Group[] = [],
      legs: T.Group[] = [];
    for (const i of sides) {
      ball(i * 0.106, 1.66, 0.207, 0.039, 0.057, 0.041, dark);
      ball(i * 0.23, 1.61, 0, 0.08, 0.13, 0.09, skin);
      if (/glasses|goggles/i.test(accessory))
        tools(body).add(
          "torus",
          i * 0.108,
          1.66,
          0.222,
          0.21,
          0.18,
          0.11,
          dark,
        );
      const arm = new T.Group(),
        leg = new T.Group();
      root.add(leg);
      body.add(arm);
      arms.push(arm);
      legs.push(leg);
      arm.position.set(i * 0.29 * broad, 1.32, 0);
      tools(arm).box(0, -0.19, 0, 0.17, 0.41, 0.21, outfit);
      tools(arm).box(0, -0.47, 0, 0.139, 0.26, 0.16, skin);
      tools(arm).ball(0, -0.62, 0, 0.165, 0.19, 0.19, skin);
      leg.position.set(i * 0.135, 0.84, 0);
      tools(leg).box(0, -0.2, 0, 0.21, 0.44, 0.24, dark);
      tools(leg).box(
        0,
        sitting ? -0.43 : -0.59,
        sitting ? 0.36 : 0,
        0.19,
        0.4,
        0.22,
        dark,
      );
      tools(leg).box(
        0,
        sitting ? -0.61 : -0.77,
        sitting ? 0.42 : 0.05,
        0.215,
        0.14,
        0.34,
        "#41343a",
      );
      if (sitting) {
        leg.children[0].rotation.x = -1.57;
        leg.children[0].position.set(0, 0, 0.18);
      }
    }
    if (sitting) {
      root.position.y =
        (-0.16 * (a.appearance.age === "young" ? 1.53 : 1.85)) / 1.94;
      tools(root).box(0, 0.455, -0.09, 0.55, 0.59, 0.52, wood);
    }
    const walk = pose.startsWith("walk");
    return {
      root,
      animate(t: number, progress: number) {
        const swing = Math.sin(t * (walk ? 7 : 3));
        body.rotation.x = a.holding
          ? 0
          : (low
              ? 0.34
              : pose === "work"
                ? 0.2
                : pose === "listen"
                  ? 0.09
                  : 0) * progress;
        body.position.z = -body.rotation.x * 0.81;
        body.position.y = a.holding
          ? 0
          : 0.012 * swing + (pose === "celebrate" ? 0.08 * Math.abs(swing) : 0);
        arms.forEach((arm, j) => {
          if (a.holding && j === 1) {
            arm.position.x = grip.x;
            arm.rotation.set(-Math.atan2(grip.z, 1.32 - grip.y), 0, 0);
            return;
          }
          const both =
            pose === "hug" ||
            pose === "receive" ||
            pose === "work" ||
            pose === "argue";
          arm.rotation.z =
            (j ? 1 : -1) *
            T.MathUtils.lerp(
              0.12,
              pose === "celebrate" ? 2.55 : pose === "hug" ? 0.65 : 0.12,
              progress,
            );
          arm.rotation.x = walk
            ? swing * (j ? -0.48 : 0.48)
            : both ||
                (j === 0 &&
                  (pose === "give" || pose === "point" || pose === "talk"))
              ? -(pose === "point" ? 1.52 : pose === "talk" ? 0.86 : 1.17) +
                swing * (pose === "argue" ? 0.44 : 0.13)
              : pose === "sit"
                ? -0.72
                : -0.07;
          arm.rotation.x *= progress;
          legs[j].rotation.x = walk ? swing * (j ? 0.54 : -0.54) : 0;
        });
      },
    };
  }
  return {
    model,
    person,
    dispose() {
      Object.values(geometry).forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
