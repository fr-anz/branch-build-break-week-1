import * as T from "three";
import { placeDetails } from "./places";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { cedar, flame, grain, noise, reflection } from "./surfaces";
import type { World } from "../../lib/world";

export function random(key: string) {
  let n = 2166136261;
  for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
export const mix = (a: string, b: string, t: number) =>
  "#" + new T.Color(a).lerp(new T.Color(b), t).getHexString();
const tau = Math.PI * 2;
export function compose(w: World, previous?: T.Scene, staged = false) {
  const scene = new T.Scene(),
    r = random(w.setting),
    [base, second, accent] = w.palette;
  const { biome: b, architecture: a, time, weather } = w,
    night = time === "night",
    sea = b === "underwater",
    space = b === "space",
    room = b === "interior",
    office = room && /\b(office|coworking|co-working|cubicle|conference room)\b/i.test(w.setting),
    ice = b === "arctic",
    city = b === "city",
    sand = b === "desert",
    forest = ["forest", "jungle"].includes(b),
    wet = ["rain", "storm"].includes(weather),
    green = forest || b === "village" || b === "suburb";
  const p = w.prosperity / 100,
    d = w.density / 100,
    steel = mix(base, "#172233", 0.48),
    light = mix(second, "#ffeed7", 0.42),
    glow = mix(accent, "#fff1cb", 0.35),
    leaf = sea ? accent : ice ? "#aacddd" : mix("#226155", second, 0.12),
    ground = ice
      ? "#d5ebff"
      : sand
        ? "#d69358"
        : green
          ? "#63835a"
          : room
            ? office ? "#74838c" : "#995535"
            : sea
              ? "#156275"
              : b === "coast"
                ? "#318fa7"
                : space
                  ? "#ae5e50"
                  : mix(steel, second, 0.13);
  const horizon = sea
    ? "#197d92"
    : space
      ? "#a66074"
      : room
        ? "#673335"
        : night
          ? mix(base, second, 0.065)
          : time === "day"
            ? mix("#cdeeff", second, 0.3)
            : mix("#ffb27e", second, 0.28);
  scene.fog = new T.FogExp2(
    horizon,
    weather === "fog" ? 0.043 : sea || wet ? 0.038 : room ? 0.028 : 0.022,
  );
  const sun = new T.DirectionalLight(
    sea ? "#8affff" : night ? "#aac4ff" : "#ffe2b9",
    night ? 1.25 : wet ? 1.65 : 3,
  );
  sun.position.set(-14, time === "day" ? 24 : 12, 5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -19,
    right: 19,
    top: 19,
    bottom: -19,
    near: 0.1,
    far: 60,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0003;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(
    sun,
    new T.HemisphereLight(
      sea ? "#5febff" : night && !room ? "#adbfff" : "#ffeedd",
      ground,
      room ? 1.7 : night ? 0.87 : 1.55,
    ),
  );
  const lamp = new T.PointLight(room ? mix(accent, "#ffdfaf", 0.56) : accent, room ? 65 : 55, 14);
  lamp.position.set(2, 3, 3);
  scene.add(lamp);
  const clock = { value: 0 };
  const sky = new T.Mesh(
    new T.SphereGeometry(105, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        clock,
        zen: {
          value: new T.Color(
            space
              ? "#06051a"
              : sea
                ? "#04203f"
                : night
                  ? "#090d26"
                  : mix(base, "#4687cc", 0.33),
          ),
        },
        rim: { value: new T.Color(horizon) },
        star: { value: night || space ? 1 : 0 },
        aur: { value: weather === "aurora" ? 1 : 0 },
        planet: { value: space ? 1 : 0 },
        cloud: { value: wet || weather === "cloudy" ? 1 : 0 },
        ocean: { value: sea ? 1 : 0 },
      },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v;uniform vec3 zen,rim;uniform float clock,star,aur,planet,cloud,ocean;
 ${noise}
 void main(){vec3 n=normalize(v);float h=max(n.y,0.);vec3 c=mix(rim,zen,smoothstep(0.,.53,h));
 vec2 uv=n.xy;float f=sin(7.*uv.x+clock*.14)+.35*sin(19.*uv.x-clock*.08);
 c+=aur*vec3(.05,.92,.6)*exp(-13.*abs(h-.32-.065*f))*(.6+.3*sin(92.*uv.x+f));
 vec2 skyUV=n.xz/(.12+h);
 if(planet<.5 && ocean<.5){
   float plume=fbm(skyUV*vec2(1.8,3.)+clock*.012);
   float mask=smoothstep(.48-cloud*.24,.78,plume)*smoothstep(.0,.18,h);
   c=mix(c,mix(rim*1.3,zen*.5,cloud),mask*.78);
 }else if(planet>.5){
   c+=vec3(.21,.11,.35)*pow(fbm(uv*5.),2.)*exp(-6.*abs(uv.y-.5*uv.x-.3));
 }
 vec2 st=uv*220.;c+=star*step(.992,hash(floor(st)))*(1.-smoothstep(.02,.28,length(fract(st)-.5)));
 float s=distance(n,normalize(vec3(-.55,.26,-1.)));
 float radius=mix(.054,.155,planet);
 c+=vec3(1.,.62,.32)*(.09/(.028+s*4.)+1.-smoothstep(radius-.002,radius,s))*(1.-cloud*.89)*(1.-ocean);
 c=mix(c,vec3(.025,.026,.10),planet*(1.-smoothstep(.147,.15,length(uv-vec2(-.46,.23)))));
 c+=vec3(1.,.48,.16)*exp(-s*6.)*(1.-star)*(1.-cloud)*(1.-ocean);
 c+=ocean*vec3(.05,.44,.57)*pow(max(0.,sin(36.*uv.x+10.*h+f)),6.)*h;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
  const fires: ReturnType<typeof flame>[] = [];
  const needles = (forest && b !== "jungle") || ice ? cedar() : null;
  const shapes = {
    crown: new T.PlaneGeometry(1, 1),
    box: new T.BoxGeometry(),
    bevel: new RoundedBoxGeometry(1, 1, 1, 1, 0.055),
    rock: new T.IcosahedronGeometry(0.5, 2),
    ball: new T.SphereGeometry(0.5, 16, 10),
    cone: new T.ConeGeometry(0.5, 1, 8),
    tube: new T.CylinderGeometry(0.5, 0.5, 1, 24),
    roof: new T.ConeGeometry(0.71, 1, 4),
    ring: new T.TorusGeometry(0.46, 0.04, 6, 40),
  };
  type Shape = keyof typeof shapes;
  const texture = grain(random("stone"));
  const matte = new T.MeshStandardMaterial({
      map: texture,
      bumpMap: texture,
      bumpScale: 0.0018,
      metalness: city || space ? 0.12 : 0.04,
      roughness: wet ? 0.28 : 0.87,
    }),
    lit = new T.MeshBasicMaterial();
  const batches = new Map<
    string,
    {
      shape: Shape;
      bright: boolean;
      items: { matrix: T.Matrix4; color: string }[];
    }
  >();
  const obj = new T.Object3D();
  let root = new T.Matrix4(),
    group = "land";
  function place(x: number, y: number, z: number, scale = 1, yaw = 0) {
    root
      .makeRotationY(yaw)
      .scale(new T.Vector3(scale, scale, scale))
      .setPosition(x, y, z);
  }
  function add(
    shape: Shape,
    x: number,
    y: number,
    z: number,
    X: number,
    Y: number,
    Z: number,
    color: string,
    rz = 0,
    ry = 0,
    bright = false,
    rx = 0,
  ) {
    obj.position.set(x, y, z);
    obj.scale.set(X, Y, Z);
    obj.rotation.set(rx, ry, rz);
    obj.updateMatrix();
    const key = group + shape + bright;
    if (!batches.has(key)) batches.set(key, { shape, bright, items: [] });
    batches
      .get(key)!
      .items.push({ matrix: obj.matrix.clone().premultiply(root), color });
  }
  const box = (
    ...args: Parameters<typeof add> extends [Shape, ...infer U] ? U : never
  ) => add(group.startsWith("focus") && !args[9] ? "bevel" : "box", ...args);
  function neon(
    x: number,
    y: number,
    z: number,
    X: number,
    Y: number,
    Z: number,
    color = glow,
  ) {
    box(x, y, z, X, Y, Z, color, 0, 0, true);
  }
  function tree() {
    const pine = (forest && b !== "jungle") || ice;
    if (sea) {
      for (let j = 0; j < 27; j++) {
        const a = j * 2.4,
          f = r(),
          h = 0.45 + r() * 1.65;
        const x = Math.sin(a) * f,
          z = Math.cos(a) * f;
        add("tube", x, h * 0.5, z, 0.12, h, 0.13, accent, -x * 0.6, a);
        add("ball", x, h, z, 0.18, 0.23, 0.18, glow, 0, 0, true);
      }
      return;
    }
    const height = pine ? 5.7 : 4;
    add("tube", 0, height * 0.37, 0, 0.23, height * 0.74, 0.23, "#523839");
    if (pine) {
      for (let j = 0; j < 4; j++)
        add(
          "crown",
          0,
          3,
          0,
          3.9,
          5.95,
          1,
          mix(leaf, ice ? "#ffffff" : "#8cbb65", r() * 0.28),
          0,
          (j * Math.PI) / 4,
        );
      return;
    }
    const count = group.startsWith("focus") ? 54 : 15;
    for (let i = 0; i < count; i++) {
      const t = i / count,
        angle = i * 2.4;
      const reach = 0.82 * (0.65 + r() * 0.45);
      const x = Math.cos(angle) * reach,
        z = Math.sin(angle) * reach;
      const y = height * (0.6 + t * 0.32);
      const width = 1.34;
      add(
        "rock",
        x,
        y,
        z,
        width,
        1.26,
        width,
        mix(leaf, ice ? "#ffffff" : "#bed478", t * 0.22 + r() * 0.07),
        0,
        angle,
      );
    }
  }
  function building(h: number, kind: string) {
    const modern = a === "modern" || a === "futuristic",
      wall = mix(steel, light, 0.09 + p * 0.32),
      traditional = a === "traditional" || kind === "house",
      broken = a === "ruined";
    if (room && kind) {
      // Indoor shops and offices are represented by counters and shelves.
      box(0, 0.54, 0, 3.6, 1.08, 1.25, wall);
      box(0, 1.13, 0, 3.83, 0.12, 1.43, light);
      for (const side of [-1, 1])
        box(side * 1.72, 1.63, -0.8, 0.13, 3.26, 0.6, steel);
      for (let j = 0; j < 4; j++) {
        box(0, 1.27 + j * 0.61, -0.8, 3.56, 0.075, 0.62, steel);
        for (let i = 0; i < 16; i++) {
          const height = 0.18 + r() * 0.32;
          box(
            i * 0.2 - 1.5,
            1.31 + height / 2 + j * 0.61,
            -0.79,
            0.168,
            height,
            0.34,
            mix(second, accent, r()),
          );
        }
      }
      return;
    }
    box(0, h / 2, 0, 4, h, 3, wall);
    box(0, h, 0, 4.28, 0.19, 3.24, steel);
    if (traditional || a === "makeshift")
      add(
        "roof",
        0,
        h + 0.66,
        0,
        4.9,
        1.45,
        4,
        a === "makeshift" ? second : "#9e4739",
        0,
        Math.PI / 4,
      );
    else if (a === "industrial" || kind === "factory")
      for (const x of [-1, 1]) add("tube", x, h + 0.9, 0, 0.53, 2, 0.53, steel);
    else if (broken)
      for (let j = 0; j < 5; j++)
        box(j * 0.75 - 1.5, h, 0, 0.69, r() * 2, 2, wall);
    else box(-0.65, h + 0.29, 0, 1.6, 0.55, 1.5, wall);
    for (let j = 0; j < Math.floor(h); j++) {
      for (let i = -2; i <= 2; i++) {
        const on = r() < 0.12 + p * 0.61;
        box(
          i * 0.73,
          j + 0.54,
          1.51,
          0.59,
          0.52,
          0.04,
          on ? mix(glow, j % 3 ? "#ffd898" : second, r() * 0.8) : steel,
          0,
          0,
          on && (night || room),
        );
        if (modern)
          box(
            2.01,
            j + 0.54,
            i * 0.54,
            0.04,
            0.5,
            0.42,
            on ? second : steel,
            0,
            0,
            on && night,
          );
      }
      if (modern || a === "industrial")
        box(0, j + 0.95, 0, 4.08, 0.085, 3.09, steel);
    }
    if (a === "futuristic" || city) {
      neon(-1.88, h * 0.55, 1.56, 0.085, h * 0.87, 0.1, accent);
      neon(0, h + 0.11, 0, 4.3, 0.055, 3.25, second);
    }
    if (a === "grand")
      for (let i = -2; i <= 2; i++)
        add("tube", i * 0.88, h / 2, 1.7, 0.33, h, 0.33, light);
    box(0, 0.87, 1.57, 0.87, 1.74, 0.12, steel);
    if (kind) {
      for (const side of [-1, 1]) {
        box(side * 1.97, h / 2, 1.53, 0.12, h, 0.19, light);
        box(side * 0.49, 0.94, 1.69, 0.07, 1.88, 0.19, light);
        neon(side * 0.61, 1.55, 1.71, 0.04, 0.46, 0.05);
      }
      box(0, 1.98, 1.86, 1.57, 0.11, 0.95, steel);
      for (let i = 0; i < 3; i++)
        box(0, 0.05 + i * 0.09, 1.92 - i * 0.15, 1.65, 0.1, 0.68, light);
      if (modern) {
        for (let i = 0; i < 6; i++)
          box(i * 0.73 - 1.825, h / 2, 1.55, 0.046, h, 0.14, steel);
        for (let i = 0; i < 3; i++)
          add(
            "tube",
            1 + i * 0.21,
            h + 0.54,
            0,
            0.05,
            1.2 + i * 0.51,
            0.05,
            steel,
          );
        neon(1.42, h + 1.68, 0, 0.085, 0.1, 0.085, "#ff503f");
      }
    }
    if (kind === "hospital") {
      neon(0, h, 1.7, 1, 0.32, 0.1, "#ff5853");
      neon(0, h, 1.7, 0.32, 1, 0.1, "#ff5853");
    }
    if (kind === "school") add("tube", 0, h + 1, 0, 0.07, 2, 0.07, steel);
    if (["shop", "market", "school"].includes(kind))
      for (let i = 0; i < 9; i++)
        box(i * 0.48 - 1.92, 2, 1.9, 0.48, 0.25, 1, i % 2 ? light : accent);
  }
  const floorMap = texture.clone();
  floorMap.repeat.set(32, 32);
  const floor = new T.Mesh(
    new T.PlaneGeometry(155, 155),
    new T.MeshStandardMaterial({
      color: ground,
      map: floorMap,
      bumpMap: floorMap,
      bumpScale: 0.028,
      roughness: wet ? 0.24 : 0.86,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.01;
  floor.receiveShadow = true;
  scene.add(floor);
  const mirror =
    !room && (wet || b === "coast") ? reflection(b === "coast", ground) : null;
  let reflectionStep = 1;
  if (mirror) {
    const render = mirror.onBeforeRender.bind(mirror);
    let frame = 0;
    mirror.onBeforeRender = (...args) => {
      if (frame++ % reflectionStep === 0) render(...args);
    };
    scene.add(mirror);
  }
  // Layered ridges break the horizon without placing terrain behind the camera.
  const terrain = !room && !city && b !== "coast";
  const ridge = new T.PlaneGeometry(
    150,
    110,
    terrain ? 150 : 1,
    terrain ? 110 : 1,
  );
  ridge.rotateX(-Math.PI / 2);
  const vertices = ridge.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i) - 19;
    const edge = T.MathUtils.smoothstep(Math.hypot(x, z), 10, 38);
    const folds =
      Math.sin(x * 0.21 + z * 0.17) +
      Math.sin(z * 0.38 - x * 0.07) * 0.62 +
      Math.cos(x * 0.65 + z * 0.24) * 0.29;
    vertices.setXYZ(
      i,
      x,
      -0.08 +
        edge *
          (2 + folds + (sand ? 0 : r() * 0.62)) *
          (sand ? 0.82 : ice ? 2.1 : 1.3),
      z,
    );
  }
  ridge.computeVertexNormals();
  const hills = new T.Mesh(ridge, floor.material);
  hills.receiveShadow = true;
  if (terrain) scene.add(hills);
  for (let i = 0; i < 52 && !room; i++) {
    let angle = i * 2.4,
      dist = 28 + r() * 32,
      H = 5 + r() * (b === "mountain" ? 34 : 14);
    add(
      "rock",
      Math.sin(angle) * dist,
      0,
      -Math.abs(Math.cos(angle) * dist) - 14,
      17,
      H * (b === "mountain" ? 1.9 : 1.04),
      17,
      mix(ground, base, r() * 0.7),
    );
  }
  for (let i = 0; i < 620; i++) {
    let x = r() * 48 - 24,
      z = r() * 43 - 31;
    if (w.landmarks[0].kind === "stadium" && Math.abs(x) < 7 && Math.abs(z) < 6)
      continue;
    if (room || b === "coast" || wet) break;
    if (staged && Math.abs(x)<5 && Math.abs(z)<4) continue;
    if (city)
      box(
        x,
        0.001,
        z,
        0.1 + r() * 1.7,
        0.009,
        0.025 + r() * 0.09,
        mix(ground, i % 3 ? second : accent, r() * 0.45),
      );
    else if (green || sea)
      for (let j = -1; j <= 1; j++)
        add(
          "cone",
          x + j * 0.08,
          0.11,
          z,
          0.12,
          0.16 + r() * (sea ? 1 : 0.47),
          0.13,
          mix(leaf, ground, r()),
          j * -0.38,
        );
    else
      add(
        "rock",
        x,
        0,
        z,
        0.1 + r() * 0.8,
        r() * 0.47,
        0.56,
        mix(ground, steel, r() * 0.55),
      );
  }
  if (staged) placeDetails(w, add);
  if (room) {
    for (let i = -20; i <= 20; i++)
      box(i, 0.002, 0, 0.978, 0.025, 49, mix(ground, steel, r() * 0.47));
    for (let i = -14; i <= 14; i++) {
      if (Math.abs(i) > 3)
        box(i, 4, -6, 0.98, 8, 0.4, mix(ground, steel, r() * 0.6));
      else {
        box(i, 4, -6, 0.99, 8, 0.25, "#364368");
        box(i, 4, -5.8, 0.07, 8, 0.1, steel);
      }
    }
    for (const y of [1, 4, 7]) box(0, y, -5.76, 29, 0.16, 0.3, steel);
    if (office) {
      // Window bays, a low run of filing cabinets and a spine of binders.
      const skyColor = night ? "#233456" : wet ? "#879cab" : "#a4d4ee";
      for (let i = -4; i <= 4; i++) {
        const x = i * 1.22;
        neon(x, 2.52, -5.52, 1.17, 3.1, 0.04, skyColor);
        const h = 0.6 + r() * 1.25;
        box(x, 1 + h / 2, -5.47, 0.86, h, 0.04, mix(steel, skyColor, 0.45));
        for (let j = 0; j < 3; j++)
          neon(x, 1.18 + j * 0.16, -5.44, 0.64, 0.044, 0.01, night ? glow : "#c0dfed");
        box(x, 0.52, -5.12, 1.2, 1, 0.72, "#697881");
        for (const y of [0.29, 0.75]) {
          box(x, y, -4.74, 1.15, 0.43, 0.05, "#b4b9b0");
          box(x, y + 0.08, -4.69, 0.26, 0.03, 0.05, steel);
        }
      }
      box(0, 1.05, -5.1, 11, 0.07, 0.88, "#c69a74");
      for (const x of [-3.6, -1.5, 2.7]) {
        for (let j = 0; j < 6; j++) {
          box(x + j * 0.1, 1.29, -5, 0.09, 0.41, 0.3, [base, second, accent][j % 3]);
          box(x + j * 0.1, 1.33, -4.845, 0.06, 0.1, 0.01, "#e7eadc");
        }
      }
    }
    if (/izakaya|caf[eé]|restaurant|bistro|pub|ramen/i.test(w.setting)) {
      // Bottles and crockery on the back bar, clear of the stage.
      for (const y of [1.3, 2.25]) {
        box(0, y, -5.44, 7.2, .1, .52, steel);
        for (let i=-9; i<=9; i++) {
          const x = i * .36;
          const color = [leaf, glow, light, steel][(i+9)%4];
          add("tube", x, y+.24, -5.4, .18, .38, .18, color);
          add("tube", x, y+.5, -5.4, .08, .14, .08, color);
          add("tube", x, y+.23, -5.4, .184, .13, .184, "#eddbbd");
        }
      }
    }
    for (const x of [-8, 8]) {
      box(x, 4, 0, 0.4, 8, 16, ground);
      for (let j = 0; j < 6; j++) box(x * 0.92, j, -2, 0.9, 0.16, 7, steel);
    }
    for (let i = -4; i <= 4; i++) {
      box(i * 1.7, 7, 0, 0.32, 0.5, 18, steel);
      const bulb = 5 + 0.6 * Math.cos(i);
      box(i * 1.7, (7 + bulb) / 2, -3, 0.035, 7 - bulb, 0.035, steel);
      add(
        "ball",
        i * 1.7,
        bulb,
        -3,
        0.46,
        0.62,
        0.46,
        glow,
        0,
        0,
        true,
      );
    }
    if(!staged) box(0, 0.04, 2, 8, 0.04, 4, accent);
    if(!staged) box(0, 0.07, 2, 7.6, 0.03, 3.6, base);
  } else {
    group = "skyline";
    for (let i = 0; i < 105; i++) {
      const r = random(w.setting + i);
      const x = ((i % 13) - 6) * 5.5 + r(),
        z = 6 - Math.floor(i / 13) * 5.8 + r();
      if (z > -7 && Math.abs(x) < 12) continue;
      place(x, 0, z, 0.8 + r() * 0.48, r() * 0.38 - 0.19);
      if (forest || a === "natural" || (ice && r() > 0.88)) tree();
      else if (r() < d * 0.88 && b !== "coast") {
        if (space || sea) {
          add("ball", 0, 0.25, 0, 5, 4, 5, second);
          neon(0, 0.86, 0, 4.8, 0.05, 3);
        } else building(city ? 4 + r() * (9 + 16 * p) : 2 + r() * 3, "");
      }
    }
    place(0, 0, 0);
    group = "land";
    if(city && staged){
      for(let i=0;i<12;i++)box(i*.68-3.74,.009,-3,.38,.014,2.1,"#dfdfd2");
      for(const x of [-3.1,3.1]){
        box(x,.012,1,.085,.02,7,"#eda847");
        box(x,1.66,-4.4,.09,3.32,.09,steel);
        neon(x,3.32,-4.4,.87,.12,.32);
      }
    }
    if (city)
      for (const x of [-5, 5]) {
        box(x, 0.025, 0, 0.12, 0.03, 68, light);
        for (let z = -26; z < 11; z += 6) {
          box(x, 2, z, 0.1, 4, 0.1, steel);
          neon(x, 4, z, 1, 0.1, 0.3);
          for (let j = 0; j < 15; j++)
            neon(
              x + r() - 0.5,
              0.03,
              z + r() * 4,
              0.06 + r() * 0.42,
              0.01,
              0.026,
              j % 2 ? accent : second,
            );
        }
      }
  }
  if (b === "coast" && /shore|beach|shack|hut|sand/i.test(w.setting)) {
    box(0, -0.13, 1, 14, 0.44, 11, "#c09b6c");
    for (let i = 0; i < 24; i++)
      add(
        "ball",
        r() * 13 - 6.5,
        0.1,
        -4 + r(),
        0.2 + r(),
        0.15 + r() * 0.35,
        0.55,
        steel,
      );
  } else if (b === "coast") {
    // A timber pier gives the cast a foothold above the reflections.
    for (let i = -19; i <= 19; i++)
      box(
        i * 0.28,
        0.032,
        staged ? 0 : 3.15,
        0.267,
        0.115,
        staged ? 8.3 : 2.3,
        mix("#77472e", "#c99062", r() * 0.75),
      );
    for (const x of [-5, -3, 3, 5])
      for (const z of [2.15, 4.15]) {
        add("tube", x, 0.22, z, 0.19, 0.84, 0.19, "#503b32");
        add("tube", x, 0.54, z, 0.2, 0.064, 0.2, light);
      }
    for (const x of [-3.7, 3.7]) box(x, 0.08, -0.25, 2.3, 0.17, 5, steel);
  }
  if (staged && /shack|hut|cabin/i.test(w.setting) && !room) {
    for (let i = 0; i < 17; i++)
      if (i < 6 || i > 10)
        box(
          -2 + i * 0.25,
          1.35,
          -3.5,
          0.238,
          2.65 + r() * 0.12,
          0.15,
          mix("#674431", "#c48b59", r()),
        );
    for (const side of [-1, 1]) {
      box(side * 2, 1.4, -4.4, 0.16, 2.75, 2, "#74442e");
      box(side * 1.08, 3.12, -4.25, 2.48, 0.16, 2.8, "#874938", -side * 0.31);
    }
    box(0, 1.35, -5.3, 4, 2.7, 0.1, "#302329");
    box(0, 2.56, -3.4, 4.3, 0.24, 0.22, "#492919");
  }
  function person(color: string, mood: string, identity = color) {
    const up = mood === "excited" || mood === "happy";
    const low = mood === "sad" || mood === "worried";
    const seed = random(identity),
      skin = mix("#85432f", "#f5bd8e", seed());
    const hair = seed() > 0.7 ? "#713d26" : "#251e26";
    const pants = mix("#182032", "#455365", seed());
    for (const side of [-1, 1]) {
      add(
        "tube",
        side * 0.103,
        0.45,
        0,
        0.164,
        0.77,
        0.18,
        pants,
        side * 0.045,
      );
      add("ball", side * 0.12, 0.067, 0.048, 0.19, 0.135, 0.32, "#171724");
      const angle = up ? 2.36 : mood === "angry" ? 0.83 : 0.22;
      const elbow = 0.23 + Math.sin(angle) * 0.29,
        y = 1.28 - Math.cos(angle) * 0.29;
      add(
        "tube",
        (side * (elbow + 0.23)) / 2,
        (1.28 + y) / 2,
        0,
        0.144,
        0.335,
        0.16,
        color,
        side * angle,
      );
      const bend = up ? 2.8 : low ? 0.2 : 0.42;
      const wrist = elbow + Math.sin(bend) * 0.25;
      const wy = y - Math.cos(bend) * 0.25;
      add(
        "tube",
        (side * (elbow + wrist)) / 2,
        (wy + y) / 2,
        0.045,
        0.116,
        0.3,
        0.124,
        color,
        side * bend,
        0,
        false,
        -0.34,
      );
      add("ball", side * wrist, wy, 0.098, 0.12, 0.16, 0.12, skin);
      add("ball", side * 0.21, 1.27, 0, 0.18, 0.2, 0.25, color);
      add(
        "ball",
        side * 0.065,
        1.594,
        low ? 0.206 : 0.145,
        0.032,
        0.034,
        0.024,
        hair,
      );
    }
    add("tube", 0, 1.065, 0, 0.48, 0.52, 0.315, color);
    add("ball", 0, 1.27, 0, 0.53, 0.236, 0.326, color);
    add("tube", 0, 1.405, 0, 0.158, 0.2, 0.16, skin);
    add("tube", 0, 0.85, 0, 0.49, 0.055, 0.32, pants);
    add("ball", 0, 1.59, low ? 0.075 : 0, 0.326, 0.39, 0.32, skin);
    add("ball", 0, 1.708, low ? 0.045 : -0.025, 0.361, 0.217, 0.356, hair);
    add("ball", 0, 1.622, low ? -0.015 : -0.094, 0.345, 0.266, 0.211, hair);
    if (space || sea) {
      add("ball", 0, 1.61, 0, 0.48, 0.51, 0.46, light);
      add("ball", 0, 1.63, 0.115, 0.44, 0.31, 0.31, steel);
      box(0, 1.18, -0.2, 0.39, 0.57, 0.23, light);
    }
  }
  (staged ? [] : w.landmarks).forEach(({ kind: k, scale, label }, i) => {
    group = "focus" + i + k;
    place(
      [0, -6, 6, -10, 10, 0][i] * Math.max(1, w.landmarks[0].scale * 0.8),
      0.02,
      [-1, -3, -4, -8, -9, -14][i],
      i ? Math.min(scale, 1.18) : scale,
      i ? (i % 2 ? 0.35 : -0.4) : -0.16,
    );
    if (b === "coast" && !["water", "boat", "bridge", "aircraft"].includes(k)) {
      const width = k === "lab" ? 6.7 : 5.4;
      box(0, -0.11, 0, width, 0.25, width, "#675447");
      for (let j = -2; j <= 2; j++) {
        add(
          "tube",
          j * width * 0.22,
          0.035,
          width * 0.5,
          0.17,
          0.23,
          0.17,
          steel,
        );
      }
    }
    const trim = mix(accent, second, random(label)() * 0.42);
    switch (k) {
      case "tree":
        tree();
        break;
      case "ruin":
      case "temple":
      case "monument": {
        for (let j = 0; j < 4; j++)
          box(0, 0.15 + j * 0.28, 0, 7 - j * 0.6, 0.3, 5 - j * 0.5, light);
        if (k === "monument") {
          add("cone", 0, 4, 0, 2, 6, 2, trim);
          add("ring", 0, 5, 0, 4, 4, 4, glow, 0, 0, true);
          break;
        }
        for (let j = 0; j < 6; j++) {
          let h = k === "ruin" && j < 2 ? 1 + j : 4,
            x = j - 2.5;
          add("tube", x, 1 + h / 2, 1, 0.61, h, 0.61, light);
          box(x, 1 + h, 1, 0.85, 0.28, 0.84, second);
        }
        if (k === "temple")
          add("roof", 0, 5.8, 0, 7, 1.45, 5, trim, 0, Math.PI / 4);
        else box(1, 5.36, 1, 4, 0.44, 0.95, light);
        break;
      }
      case "rocket":
      case "aircraft": {
        if (k === "aircraft")
          root
            .multiply(new T.Matrix4().makeTranslation(0, 3, 0))
            .multiply(new T.Matrix4().makeRotationZ(1.45));
        add("tube", 0, 3.3, 0, 1.65, 5, 1.65, light);
        add("cone", 0, 6.8, 0, 1.65, 2, 1.65, trim);
        for (const j of [1, 4, 5.6])
          add("tube", 0, j, 0, 1.7, 0.22, 1.7, steel);
        for (const s of [-1, 1])
          add(
            "cone",
            s * 1.03,
            1.33,
            0,
            1.1,
            k === "aircraft" ? 5 : 2.6,
            0.8,
            trim,
            -s * 0.3,
          );
        for (const side of [-1, 1]) {
          add("tube", side * 0.87, 2.35, 0, 0.43, 3.18, 0.43, light);
          add("cone", side * 0.87, 4.24, 0, 0.44, 0.61, 0.44, trim);
          add("tube", side * 0.87, 0.6, 0, 0.46, 0.34, 0.46, steel);
          for (let j = 0; j < 7; j++)
            box(side * 0.54, 1.65 + j * 0.22, 0.65, 0.13, 0.055, 0.08, steel);
        }
        add("tube", 0, 0.49, 0, 1.12, 0.75, 1.12, steel);
        add("ring", 0, 4.8, 0.77, 0.79, 0.79, 0.79, steel);
        add("ball", 0, 4.8, 0.74, 0.62, 0.62, 0.24, second, 0, 0, true);
        break;
      }
      case "stadium":
        for (let j = 0; j < 48; j++) {
          const t = (tau * j) / 48,
            x = Math.sin(t) * 7,
            z = Math.cos(t) * 5;
          if (z > 2) continue;
          box(x, 1, z, 1.1, 2, 1.3, steel, 0, t);
          for (let l = 0; l < 4; l++) {
            box(x, 1 + l * 0.47, z, 1.04, 0.26, 1.4, second, 0, t);
            for (let m = 0; m < 4; m++)
              add(
                "ball",
                x + r() - 0.5,
                1.3 + l * 0.47,
                z + 0.48,
                0.24,
                0.35,
                0.24,
                r() > 0.5 ? trim : light,
              );
          }
          if (j % 6 === 0) {
            box(x, 3, z, 0.13, 6, 0.15, steel);
            neon(x, 6, z, 2, 0.65, 0.24, "#fffada");
          }
        }
        for (const side of [-1, 1]) {
          box(side * 5.8, 0.056, 0, 0.056, 0.02, 7.6, light);
          box(0, 0.056, side * 3.8, 11.6, 0.02, 0.056, light);
          for (const z of [-1, 1])
            box(side * 5.7, 0.59, z, 0.075, 1.15, 0.075, light);
          box(side * 5.7, 1.15, 0, 0.075, 0.075, 2.07, light);
        }
        box(0, 0.056, 0, 0.056, 0.02, 7.6, light);
        box(0, 0.02, 0, 12, 0.04, 8, "#358660");
        add("ring", 0, 0.06, 0, 3, 3, 0.3, light, 0, 0, false, Math.PI / 2);
        break;
      case "bridge":
        for (const x of [-4, 4]) {
          for (const z of [-1, 1]) box(x, 2, z, 0.23, 4, 0.23, steel);
          box(x, 3.92, 0, 0.3, 0.25, 2.45, trim);
          for (let i = -3; i <= 3; i++) {
            if (!i || Math.abs(x + i) > 6) continue;
            for (const z of [-1, 1])
              add(
                "tube",
                x + i * 0.5,
                2.5,
                z,
                0.048,
                Math.hypot(i, 2.8),
                0.048,
                light,
                Math.atan(i / 2.8),
              );
          }
        }
        for (let j = -6; j <= 6; j++) {
          box(j, 1, 0, 1, 0.25, 2, light);
          box(j, 0.8, 1, 0.09, 2, 0.09, steel);
          box(j, 1.8, 1, 1, 0.1, 0.1, trim);
        }
        break;
      case "farm":
        for (let j = -4; j <= 4; j++)
          for (let l = -3; l <= 3; l++)
            add("cone", j * 0.7, 0.45, l * 0.66, 0.55, 0.91, 0.55, leaf);
        break;
      case "water":
        if (b === "coast") {
          // Water already spans the scene. Mark the channel with navigation buoys.
          for (const side of [-1, 1]) {
            const x = side * 2.24;
            add("ball", x, 0.09, -1, 0.49, 0.41, 0.49, trim);
            add("tube", x, 0.49, -1, 0.086, 0.82, 0.086, light);
            add(
              "ball",
              x,
              0.93,
              -1,
              0.17,
              0.17,
              0.17,
              side > 0 ? "#87ffd8" : "#ff866a",
              0,
              0,
              true,
            );
          }
        } else if (!sea) {
          add("tube", 0, 0.03, 0, 7, 0.09, 5, "#4ab9cf");
        }
        break;
      case "crowd":
        for (let j = 0; j < 17; j++) {
          const old = root.clone();
          root.multiply(
            new T.Matrix4().makeTranslation(r() * 5 - 2.5, 0, r() * 3),
          );
          person(j % 2 ? trim : light, "excited");
          root = old;
        }
        break;
      case "fire":
        if (room) {
          box(0, 1.4, -0.74, 3.5, 2.8, 0.52, steel);
          for (const x of [-1.42, 1.42])
            for (let j = 0; j < 6; j++)
              box(
                x,
                0.21 + j * 0.43,
                -0.12,
                0.73,
                0.407,
                1.2,
                mix(second, steel, r() * 0.7),
              );
          box(0, 2.65, -0.14, 3.87, 0.32, 1.65, light);
          box(0, 4.85, -0.45, 2.1, 4.3, 1, steel);
          for (let j = 0; j < 5; j++)
            add(
              "tube",
              0,
              0.13 + j * 0.085,
              j * 0.14,
              0.21,
              1.64,
              0.21,
              "#522322",
              1.56,
            );
        }
        {
          const fire = flame(clock);
          fire.applyMatrix4(
            root
              .clone()
              .multiply(
                new T.Matrix4().makeTranslation(0, 1.3, room ? 0.64 : 0),
              ),
          );
          fires.push(fire);
          scene.add(fire);
        }
        break;
      case "boat":
        add("ball", 0, 0.28, 0, 5, 1.25, 2, trim);
        box(0, 0.71, 0, 3.71, 0.12, 1.54, light);
        box(-0.85, 0.99, 0, 1.24, 0.51, 1.2, steel);
        box(-0.85, 1.27, 0, 1.37, 0.09, 1.25, light);
        for (const x of [-1.25, -0.87, -0.49])
          neon(x, 1.06, 0.61, 0.27, 0.19, 0.03);
        for (let i = -3; i <= 3; i++)
          add(
            "ball",
            i * 0.48,
            0.45,
            0.95 - Math.abs(i) * 0.058,
            0.14,
            0.14,
            0.066,
            steel,
          );
        box(0, 2, 0, 0.1, 4, 0.1, steel);
        add("cone", 0.55, 2.4, 0, 1.85, 3, 0.1, light, 0.32);
        break;
      case "vehicle":
        for (const side of [-1, 1]) {
          for (const z of [-0.57, 0.57])
            neon(
              side * 1.8,
              0.74,
              z,
              0.09,
              0.19,
              0.31,
              side === 1 ? "#fff4cf" : "#ec4527",
            );
          for (const x of [-1, 1])
            add(
              "tube",
              x,
              0.42,
              side * 0.96,
              0.41,
              0.084,
              0.41,
              light,
              0,
              0,
              false,
              Math.PI / 2,
            );
          for (const x of [-0.48, 0.48])
            box(x, 1.28, side * 0.72, 0.81, 0.41, 0.03, second);
        }
        box(0, 0.68, 0, 3.6, 0.78, 1.6, trim);
        box(0, 1.25, 0, 2, 0.66, 1.43, steel);
        for (const x of [-1, 1])
          for (const z of [-0.8, 0.8])
            add("ball", x, 0.42, z, 0.8, 0.8, 0.37, "#171927");
        break;
      case "tent":
        add("roof", 0, 1, 0, 4, 2, 4, trim, 0, 0.785);
        break;
      case "stage":
      case "studio":
      case "screen":
        for (const x of [-2.93, 2.93]) {
          box(x, 2, -0.9, 0.18, 4.5, 0.24, steel);
          box(x, 1, 0.44, 0.68, 1.9, 0.72, steel);
          for (const y of [0.5, 1.38])
            add("ring", x, y, 0.82, 0.58, 0.58, 0.58, light);
          for (let i = 0; i < 5; i++)
            neon(x, 2 + i * 0.43, -0.71, 0.14, 0.3, 0.12);
        }
        box(0, 0.23, 0, 6, 0.46, 3, steel);
        box(0, 2.5, -1, 5.5, 3.35, 0.25, steel);
        neon(0, 2.5, -0.84, 5.22, 3, 0.09, second);
        for (let j = 0; j < 24; j++)
          neon(j * 0.2 - 2.3, 2.5, -0.77, 0.09, r() * 2, 0.05, accent);
        break;
      case "lab":
        add("ball", 0, 1, 0, 6, 5, 6, light);
        add("tube", 0, 1.56, 0, 6.1, 1.27, 6.1, steel);
        for (let j = 0; j < 24; j++)
          box(
            Math.sin((j * tau) / 24) * 3.04,
            1.56,
            Math.cos((j * tau) / 24) * 3.04,
            0.59,
            0.8,
            0.09,
            accent,
            0,
            (j * tau) / 24,
            true,
          );
        for (let j = 0; j < 16; j++) {
          const angle = (j * tau) / 16;
          add(
            "tube",
            Math.sin(angle) * 2.95,
            0.57,
            Math.cos(angle) * 2.95,
            0.17,
            1.35,
            0.17,
            steel,
          );
        }
        for (const y of [0.85, 2.26]) {
          add("tube", 0, y, 0, 6.22, 0.12, 6.22, light);
          add("tube", 0, y + 0.1, 0, 6.19, 0.042, 6.19, glow, 0, 0, true);
        }
        for (let j = 0; j < 3; j++)
          add("tube", j * 0.29, 3.94, 0, 0.04, 0.92 + j * 0.55, 0.04, steel);
        add("ball", 0.56, 4.95, 0, 0.14, 0.14, 0.14, glow, 0, 0, true);
        add("tube", 0, 3.55, 0, 2, 0.6, 2, steel);
        break;
      default:
        building(
          k === "tower" ? 10 : k === "apartment" ? 6 : k === "office" ? 5 : 3,
          k,
        );
    }
  });
  (staged ? [] : w.characters).forEach(({ name, role, mood }, i) => {
    group = "actor" + i;
    place(
      (i % 2 ? 1 : -1) * (1.6 + i * 0.5),
      b === "coast" || room ? 0.09 : 0.01,
      2.7 + i * 0.28,
      1,
      i % 2 ? -0.84 : 0.84,
    );
    person(mix(accent, light, random(name + role)()), mood, name);
  });
  place(0, 0, 0);
  // A loose flock above the skyline, or fish in the water column.
  group = "flock";
  if (!room && !space && !city)
    for (let i = 0; i < 14; i++) {
      const x = r() * 8,
        y = r() * 2,
        z = r() * 3;
      if (sea) {
        add("rock", x, y, z, 0.62, 0.19, 0.18, light);
        add("cone", x - 0.3, y, z, 0.24, 0.22, 0.1, accent, -1.57);
      } else
        for (const j of [-1, 1])
          box(x + j * 0.17, y, z, 0.4, 0.045, 0.11, steel, j * 0.47);
    }
  const moving: T.InstancedMesh[] = [];
  const morphs: {
    mesh: T.InstancedMesh;
    from: Float32Array;
    to: Float32Array;
  }[] = [];
  for (const [key, { shape, bright, items }] of batches) {
    // Transfer matching GPU buffers out of the retiring scene before disposal.
    const prior = previous?.getObjectByName(key);
    const reuse =
      prior instanceof T.InstancedMesh &&
      prior.instanceMatrix.count >= items.length;
    const material =
      shape === "crown" && needles ? needles : bright ? lit : matte;
    const mesh = reuse
      ? prior
      : new T.InstancedMesh(shapes[shape], material, items.length);
    const from =
      reuse && key.startsWith("focus") && mesh.count === items.length
        ? new Float32Array(mesh.instanceMatrix.array)
        : null;
    if (reuse) {
      mesh.geometry = shapes[shape];
      mesh.material = material;
      mesh.count = items.length;
      mesh.boundingSphere = null;
      mesh.boundingBox = null;
      mesh.position.setScalar(0);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.setScalar(1);
      mesh.userData = {};
    }
    items.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new T.Color(color));
    });
    if (from)
      morphs.push({
        mesh,
        from,
        to: new Float32Array(mesh.instanceMatrix.array),
      });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.name = key;
    mesh.castShadow = !bright;
    mesh.receiveShadow = !bright;
    scene.add(mesh);
    if (key.startsWith("actor")) moving.push(mesh);
  }
  const rain = wet && !room,
    count = rain ? 2400 : 740,
    points = new Float32Array(count * 3);
  for (let i = 0; i < count; i++)
    points.set([r() * 42 - 21, r() * 21, r() * 40 - 28], 3 * i);
  const dust = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(points, 3),
    ),
    new T.PointsMaterial({
      color: weather === "dust" ? "#ffcc88" : "#daffff",
      size: rain ? 0.048 : weather === "snow" ? 0.096 : 0.043,
      transparent: true,
      opacity: rain ? 0.56 : 0.82,
      depthWrite: false,
    }),
  );
  scene.add(dust);
  const streaks = new T.LineSegments(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(count * 6), 3),
    ),
    new T.LineBasicMaterial({
      color: "#abe3ff",
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
    }),
  );
  if (rain) {
    scene.add(streaks);
    streaks.frustumCulled = false;
  }
  const flock = scene.children.filter((m) => m.name.startsWith("flock"));

  return {
    scene,
    update(t: number, dt: number, quality: number, progress: number) {
      // Identical landmark batches retain their buffers and interpolate their local transforms.
      for (const { mesh, from, to } of morphs) {
        const values = mesh.instanceMatrix.array;
        for (let i = 0; i < mesh.count * 16; i++)
          values[i] = T.MathUtils.lerp(from[i], to[i], progress);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.boundingSphere = null;
      }
      if (progress === 1) morphs.length = 0;
      if (mirror) {
        reflectionStep = quality < 0.8 ? 3 : 1;
        (mirror.material as T.ShaderMaterial).uniforms.clock.value = t;
      }
      dust.geometry.setDrawRange(0, quality < 0.8 ? count / 2 : count);
      streaks.geometry.setDrawRange(0, quality < 0.8 ? count : count * 2);
      for (const m of flock) {
        m.position.set(
          ((t * (sea ? 0.78 : 1.7) + 13) % 50) - 25,
          (sea ? 3 : 6) + Math.sin(t) * 0.27,
          -6,
        );
        m.rotation.z = 0.07 * Math.sin(t * 2);
      }
      clock.value = t;
      lamp.intensity = (room ? 65 : 55) * (1 + 0.05 * Math.sin(t * 4));
      for (const mesh of moving) {
        const i = Number(mesh.name[5]);
        mesh.position.y =
          Math.sin(t * 3 + i) *
          (w.characters[i].mood === "excited" ? 0.035 : 0.009);
        mesh.rotation.z = 0.009 * Math.sin(t * 2 + i);
      }
      for (let i = 1; i < points.length; i += 3)
        points[i] =
          (points[i] +
            21 +
            dt *
              (rain ? -14 : sea ? 0.68 : weather === "snow" ? -1.3 : -0.26)) %
          21;
      if (rain) {
        const pos = streaks.geometry.attributes.position;
        for (let i = 0; i < count; i++) {
          const x = points[i * 3],
            y = points[i * 3 + 1],
            z = points[i * 3 + 2];
          pos.setXYZ(i * 2, x, y, z);
          pos.setXYZ(i * 2 + 1, x + 0.065, y + 0.48, z);
        }
        pos.needsUpdate = true;
      }
      dust.geometry.attributes.position.needsUpdate = true;
      dust.position.x = Math.sin(t * 0.45) * 1.4;
      streaks.position.x = dust.position.x;
    },
    dispose() {
      mirror?.geometry.dispose();
      mirror?.dispose();
      for (const fire of fires) {
        fire.material.dispose();
        fire.geometry.dispose();
      }
      needles?.map?.dispose();
      needles?.dispose();
      texture.dispose();
      floorMap.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      ridge.dispose();
      streaks.material.dispose();
      streaks.geometry.dispose();
      sun.shadow.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
      matte.dispose();
      lit.dispose();
      dust.material.dispose();
      dust.geometry.dispose();
      Object.values(shapes).forEach((g) => g.dispose());
      scene.children.forEach((m) => {
        if (m instanceof T.InstancedMesh) m.dispose();
      });
    },
  };
}
