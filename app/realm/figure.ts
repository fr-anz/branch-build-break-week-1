import * as T from "three";
import { grip, seatedDrop, type Stage } from "../../lib/stage";
import type { Toolbox } from "./models";

type Actor = Stage["actors"][number];
const dark = "#202435",
  cream = "#fdf1db",
  brass = "#daa457";
const down = new T.Vector3(0, -1, 0);
function bone(
  parent: T.Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
) {
  const joint = new T.Bone();
  joint.name = name;
  joint.position.set(x, y, z);
  parent.add(joint);
  return joint;
}

// Solve a two-link chain in the parent frame. Project a bend direction
// onto the plane normal to the reach vector to keep elbows and knees stable.
function chain(
  parent: T.Object3D,
  name: string,
  x: number,
  y: number,
  length: number,
) {
  const upper = bone(parent, name, x, y, 0);
  const lower = bone(upper, name + " joint", 0, -length, 0);
  const end = bone(lower, name + " tip", 0, -length, 0);
  const dir = new T.Vector3(),
    offset = new T.Vector3(),
    midpoint = new T.Vector3();
  const inverse = new T.Quaternion();
  function reach(goal: T.Vector3, side: number, leg = false) {
    dir.subVectors(goal, upper.position);
    const distance = T.MathUtils.clamp(dir.length(), 0.01, 2 * length - 0.0001);
    if (dir.lengthSq() < 1e-8) dir.copy(down);
    dir.normalize();
    offset.set(leg ? 0 : side * 0.56, leg ? 0 : -0.75, leg ? 1 : -0.72);
    offset.addScaledVector(dir, -offset.dot(dir));
    if (offset.lengthSq() < 1e-8) offset.set(1, 0, 0).cross(dir);
    offset.setLength(Math.sqrt(length * length - distance * distance * 0.25));
    midpoint
      .copy(dir)
      .multiplyScalar(distance * 0.5)
      .add(offset);
    upper.quaternion.setFromUnitVectors(down, midpoint.normalize());
    inverse.copy(upper.quaternion).invert();
    midpoint
      .copy(dir)
      .multiplyScalar(distance * 0.5)
      .sub(offset);
    lower.quaternion
      .setFromUnitVectors(down, midpoint.normalize())
      .premultiply(inverse);
    end.quaternion.copy(lower.quaternion).invert().multiply(inverse);
  }
  return { upper, lower, end, reach };
}

export function figure(
  tools: Toolbox,
  a: Actor,
  hasSeat: boolean,
  target?: T.Vector3,
  keyboard = false,
) {
  const root = new T.Group();
  const { outfit, hair, skin, accessory, build, style, hairstyle } =
    a.appearance;
  const pose = a.action,
    seated = pose === "sit",
    walk = pose.startsWith("walk");
  const low = pose === "slump" || a.mood === "sad",
    delighted =
      a.mood === "excited" || a.mood === "happy" || pose === "celebrate";
  const broad = /broad|athletic|stocky/i.test(build)
    ? 1.14
    : /slim|slender/i.test(build)
      ? 0.92
      : 1;
  const seed = Array.from(a.id + hair).reduce(
    (v, c) => (v * 31 + c.charCodeAt(0)) >>> 0,
    0,
  );
  const phase = (seed % 63) * 0.1;
  const shade = (color: string, factor: number) =>
    "#" + new T.Color(color).multiplyScalar(factor).getHexString();
  const trim = shade(outfit, 0.48),
    pants = shade(dark, 1.55);
  const hip = bone(root, "pelvis", 0, seated ? 0.84 - seatedDrop : 0.84, 0);
  const torso = bone(hip, "spine", 0, 0, 0);
  const head = bone(torso, "head", 0, 0.61, 0);
  const body = tools(torso, "fabric"),
    face = tools(head, "skin"),
    locks = tools(head, "hair");
  const formal = /suit|blazer|coat/i.test(style ?? "");
  const apron = /apron|chef/i.test(style ?? "");
  const hoodie = /hood|sweat/i.test(style ?? "");
  const hat = /cap|hat|helmet/i.test(accessory);
  const sides = [-1, 1];
  body.ball(0, 0.015, 0, 0.46 * broad, 0.24, 0.33, pants);
  body.box(0, 0.268, 0, 0.46 * broad, 0.51, 0.316, outfit);
  body.ball(0, 0.465, 0, 0.54 * broad, 0.19, 0.336, outfit);
  body.box(0, 0.056, 0, 0.466 * broad, 0.047, 0.32, trim);
  body.tube(0, 0.574, 0, 0.17, 0.18, 0.17, skin);
  body.box(0, 0.42, 0.156, 0.137, 0.224, 0.027, formal ? cream : trim);
  if (hoodie) body.ball(0, 0.505, -0.135, 0.53, 0.24, 0.29, trim);
  if (apron) body.box(0, 0.175, 0.17, 0.36, 0.54, 0.034, "#c79656");
  for (const side of sides) {
    body.box(
      side * 0.083,
      0.474,
      0.176,
      0.08,
      0.18,
      0.041,
      formal ? trim : cream,
      -side * 0.52,
    );
    if (hoodie) body.tube(side * 0.066, 0.35, 0.187, 0.014, 0.19, 0.014, cream);
    if (apron) body.box(side * 0.14, 0.45, 0.165, 0.039, 0.19, 0.04, "#c79656");
  }
  if (formal) body.box(0, 0.337, 0.19, 0.044, 0.27, 0.028, "#ae4741");
  else if (!hoodie && !apron)
    body.box(0.134, 0.33, 0.163, 0.105, 0.093, 0.018, trim);
  if (/bag|satchel|pack/i.test(accessory)) {
    body.box(0, 0.27, 0.203, 0.057, 0.705, 0.033, "#7d492f", -0.64);
    body.box(0.232, 0.093, 0.08, 0.167, 0.229, 0.315, "#965531");
    body.box(0.232, 0.135, 0.237, 0.061, 0.051, 0.022, brass);
  }
  face.ball(0, 0.205, 0, 0.473, 0.515, 0.454, skin);
  face.ball(0, 0.157, 0.214, 0.055, 0.056, 0.05, shade(skin, 0.87));
  const mouth = face.ball(0, 0.098, 0.201, 0.09, 0.017, 0.022, "#773e43");
  const eyes: T.Mesh[] = [];
  const glasses = /glasses|goggles/i.test(accessory);
  const cut = hairstyle || ["side part", "curls", "crop", "bun"][seed % 4];
  if (!/bald/i.test(cut)) {
    locks.ball(0, 0.266, -0.082, 0.507, 0.45, 0.355, hair);
    locks.ball(0, 0.39, -0.025, 0.51, 0.24, 0.461, hair);
    if (!hat && /curly|curls|coils/i.test(cut)) {
      for (let i = 0; i < 9; i++) {
        const theta = (i * Math.PI * 2) / 9;
        locks.ball(
          Math.cos(theta) * 0.194,
          0.379 + 0.028 * Math.sin(i * 3),
          Math.sin(theta) * 0.168,
          0.189,
          0.186,
          0.179,
          hair,
        );
      }
    } else if (!hat)
      locks.ball(-0.065, 0.36, 0.122, 0.348, 0.134, 0.169, hair, 0.29);
    if (/bun|ponytail/i.test(cut))
      locks.ball(0, 0.41, -0.239, 0.264, 0.262, 0.258, hair);
    if (/long|bob/i.test(cut))
      locks.ball(0, 0.15, -0.162, 0.51, 0.506, 0.228, hair);
  }
  if (hat) {
    locks.ball(0, 0.415, -0.012, 0.561, 0.264, 0.546, outfit);
    locks.box(0, 0.365, 0.202, 0.452, 0.04, 0.29, trim);
    locks.box(0, 0.424, 0.256, 0.088, 0.063, 0.024, cream);
  }
  if (glasses) face.box(0, 0.218, 0.244, 0.075, 0.013, 0.013, dark);
  for (const i of sides) {
    face.ball(i * 0.228, 0.174, 0, 0.068, 0.105, 0.074, skin);
    const eye = face.ball(i * 0.094, 0.208, 0.21, 0.046, 0.061, 0.034, dark);
    eyes.push(eye);
    eyes.push(
      face.ball(i * 0.094 - 0.007, 0.219, 0.228, 0.014, 0.014, 0.009, cream),
    );
    const expression =
      low || a.mood === "worried" ? -0.32 : a.mood === "angry" ? 0.39 : 0.09;
    face.box(
      i * 0.097,
      0.273,
      0.205,
      0.085,
      0.016,
      0.024,
      hair,
      i * expression,
    );
    face.ball(i * 0.141, 0.159, 0.18, 0.059, 0.022, 0.018, shade(skin, 0.75));
    if (delighted || low)
      face.box(
        i * 0.048,
        0.098,
        0.201,
        0.043,
        0.015,
        0.013,
        "#773e43",
        i * (low ? -0.5 : 0.5),
      );
    if (glasses) {
      face.add("torus", i * 0.101, 0.211, 0.237, 0.194, 0.167, 0.077, dark);
      face.box(i * 0.199, 0.216, 0.123, 0.014, 0.017, 0.233, dark);
    }
  }
  if (seated && !hasSeat) {
    const seat = tools(root);
    seat.box(0, 0.43, -0.04, 0.62, 0.1, 0.6, "#985737");
    seat.box(0, 0.7, -0.3, 0.62, 0.48, 0.09, "#985737");
    for (const x of sides)
      for (const z of sides)
        seat.box(x * 0.24, 0.19, z * 0.22 - 0.04, 0.06, 0.38, 0.06, dark);
  }
  const limbs = sides.map((side) => {
    const label = side === 1 ? "right" : "left";
    const arm = chain(
      torso,
      label + " arm",
      side * 0.284 * broad,
      0.463,
      0.354,
    );
    const leg = chain(hip, label + " leg", side * 0.123, 0, 0.374);
    const sleeve = tools(arm.upper, "fabric"),
      cuff = tools(arm.lower, "fabric");
    sleeve.ball(0, -0.028, 0, 0.198, 0.192, 0.208, outfit);
    sleeve.tube(0, -0.175, 0, 0.173, 0.325, 0.173, outfit);
    cuff.ball(0, 0, 0, 0.168, 0.155, 0.171, trim);
    cuff.tube(
      0,
      -0.155,
      0,
      0.146,
      0.308,
      0.146,
      formal || hoodie ? outfit : skin,
    );
    cuff.tube(0, -0.291, 0, 0.158, 0.046, 0.158, formal ? cream : trim);
    const palm = tools(arm.end, "skin");
    palm.ball(0, 0, 0, 0.141, 0.153, 0.158, skin);
    palm.ball(-side * 0.061, 0.015, 0.029, 0.059, 0.086, 0.071, skin);
    if (pose === "point" && side === 1)
      palm.box(0, 0.018, 0.102, 0.054, 0.057, 0.153, skin);
    const thigh = tools(leg.upper, "fabric"),
      calf = tools(leg.lower, "fabric"),
      shoe = tools(leg.end);
    thigh.tube(0, -0.187, 0, 0.218, 0.384, 0.234, pants);
    calf.ball(0, 0, 0, 0.207, 0.19, 0.224, pants);
    calf.tube(0, -0.18, 0, 0.188, 0.364, 0.197, pants);
    shoe.ball(0, -0.016, 0.053, 0.208, 0.143, 0.339, dark);
    shoe.box(0, -0.074, 0.056, 0.203, 0.04, 0.322, cream);
    return { side, arm, leg };
  });
  const goal = new T.Vector3(),
    rest = new T.Vector3(),
    inv = new T.Quaternion();
  const typing = keyboard && (seated || pose === "work");
  function animate(t: number, progress: number, still = false) {
    const wave = still ? 0 : Math.sin(t * 2.6 + phase),
      stride = walk && !still ? Math.sin(t * 6 + phase) * progress : 0;
    const blink = still
      ? 1
      : Math.min(1, Math.abs(((t + phase) % 4.2) - 2.1) * 14 + 0.05);
    eyes.forEach((eye, i) => {
      eye.scale.y = (i % 2 ? 0.014 : 0.061) * blink;
    });
    mouth.scale.y =
      pose === "talk" || pose === "argue" ? 0.034 + 0.016 * wave : 0.017;
    hip.position.y =
      (seated ? 0.84 - seatedDrop : 0.84) - 0.045 * stride * stride;
    torso.rotation.x =
      (low
        ? 0.28
        : typing
          ? 0.15
          : pose === "work"
            ? 0.14
            : pose === "listen"
              ? 0.08
              : 0) *
        progress +
      0.009 * wave;
    inv.copy(torso.quaternion).invert();
    head.rotation.x =
      (typing ? 0.12 : low ? 0.23 : pose === "celebrate" ? -0.24 : 0) +
      0.032 * wave;
    head.rotation.y =
      (target
        ? T.MathUtils.clamp(Math.atan2(target.x, target.z), -0.48, 0.48)
        : 0) +
      wave * 0.041;
    for (const { side, arm, leg } of limbs) {
      const step = side * stride;
      goal.set(
        side * 0.123,
        0.094 -
          hip.position.y +
          (walk && !still
            ? 0.12 * Math.max(0, side * Math.cos(t * 6 + phase))
            : 0),
        seated ? 0.37 : 0.24 * step,
      );
      leg.reach(goal, 0, true);
      const held = side === 1 && a.holding;
      const homeX = side * 0.331 * broad;
      if (held) {
        goal.set(grip.x, grip.y - 0.84, grip.z);
        if (pose === "talk" || pose === "give") goal.y += 0.038 * wave;
        if (pose === "give") goal.z += 0.067 * progress;
      } else if (typing && target) {
        goal.copy(target).sub(hip.position);
        goal.x += side * 0.115;
        goal.y += still ? 0 : 0.018 * Math.sin(13 * t + side * 2);
      } else if (pose === "celebrate")
        goal.set(side * 0.61, 1.06, 0.18 + wave * 0.09);
      else if (pose === "point" && side === 1 && target)
        goal.copy(target).sub(hip.position);
      else if (pose === "hug") goal.set(side * 0.44, 0.39, 0.61);
      else if (
        pose === "work" ||
        pose === "receive" ||
        pose === "give" ||
        pose === "argue"
      )
        goal.set(side * 0.22, 0.22 + 0.068 * wave * side, 0.55 + 0.045 * wave);
      else if (pose === "talk" && side === -1)
        goal.set(-0.36, 0.24 + wave * 0.115, 0.44);
      else if (seated) goal.set(side * 0.21, 0.155, 0.338);
      else goal.set(homeX, -0.214, 0.07 - step * 0.26);
      if (!held && !seated && progress < 1)
        goal.lerp(rest.set(homeX, -0.214, 0.07), 1 - progress);
      arm.reach(goal.applyQuaternion(inv), side);
      arm.end.quaternion.premultiply(inv);
    }
  }
  animate(0, 1, true);
  return { root, animate, palm: limbs[1].arm.end };
}
