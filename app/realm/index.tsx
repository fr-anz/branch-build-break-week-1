"use client";
import { useEffect, useRef } from "react";
import * as T from "three";
import type { RealmProps, World } from "../../lib/world";
import { staging } from "./staging";
import { compose } from "./art";

const fragmentShader = `
uniform sampler2D frame,previous;
uniform float quality,fade,spectral,end,forming,time,energy;
uniform vec3 tint;
varying vec2 uv0;
void main(){
 vec2 q=uv0-.5;
 float r=length(q);
 vec2 uv=uv0+spectral*.004*sin(uv0.y*68.+time*14.)*vec2(1.,0.);
 vec3 c=texture2D(frame,uv).rgb;
 vec3 halo=vec3(0.);
 for(int i=0;i<8;i++){
 if(quality<.8 && i>=3) break;
 float a=float(i)*2.39996;
 vec2 offset=vec2(cos(a),sin(a))*(.002+.002*float(i));
 halo+=max(texture2D(frame,uv+offset).rgb-.62,0.);
 }
 c=pow(c+halo*.17,vec3(.455));
 c=smoothstep(vec3(-.06),vec3(1.08),c)*.65+c*.35;
 c+=.018*(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5);
 float l=dot(c,vec3(.299,.587,.114));
 c=mix(vec3(l),c,energy)*tint;
 c=mix(c,vec3(.21,.74,1.)*(l+.14)+.07*sin(uv.y*480.+time*5.),spectral*.86);
 c=mix(c,vec3(.012,.019,.065)+vec3(.18,.23,.51)*exp(-r*6.),forming);
 if(forming>0.){
 for(int i=0;i<3;i++){
 vec2 v=q*(32.+float(i)*18.)+vec2(.3,time*(.23+float(i)*.14));
 float h=fract(sin(dot(floor(v),vec2(57.,111.)))*4503.);
 c+=forming*vec3(.56,.83,1.)*step(.84,h)*exp(-length(fract(v)-.5)*26.)*(1.+sin(time+h*200.));
 }}
 c*=1.-.72*r*r;
 c*=1.-end*(.72-.58*smoothstep(.19,.67,r));
 gl_FragColor=vec4(mix(texture2D(previous,uv0).rgb,c,fade),1.);
}`;
const clamp = T.MathUtils.clamp;
function start(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  read: () => RealmProps,
) {
  const actors = staging(() => {
    dirty = true;
  });
  let stageKey = "",
    lastProps: RealmProps | undefined;
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const camera = new T.PerspectiveCamera(46, 1, 0.08, 160),
    screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const frame = new T.WebGLRenderTarget(1, 1, { samples: 2 });
  frame.texture.colorSpace = T.SRGBColorSpace;
  const previous = new T.FramebufferTexture(1, 1);
  const u = {
    frame: { value: frame.texture },
    previous: { value: previous },
    quality: { value: 1 },
    fade: { value: 1 },
    spectral: { value: 0 },
    end: { value: 0 },
    forming: { value: 1 },
    energy: { value: 1 },
    time: { value: 0 },
    tint: { value: new T.Vector3(1, 1, 1) },
  };
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader:
        "varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader,
    }),
  );
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let world: World | null = null,
    art: ReturnType<typeof compose> | undefined,
    key = "",
    worldKey = "",
    last = performance.now(),
    elapsed = 0,
    duration = 1,
    angle = 0,
    pitch = 0,
    zoom = 1,
    ratio = 1,
    total = 0,
    frames = 0,
    first = true;
  let dirty = true;
  const pointers = new Map<number, T.Vector2>();
  const signal = new AbortController(),
    options = { signal: signal.signal };
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
    },
    options,
  );
  canvas.addEventListener(
    "lostpointercapture",
    (e) => pointers.delete(e.pointerId),
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const old = pointers.get(e.pointerId);
      if (!old) return;
      const next = new T.Vector2(e.clientX, e.clientY),
        other = [...pointers.values()].find((p) => p !== old);
      if (other)
        zoom = clamp(
          (zoom * old.distanceTo(other)) / Math.max(1, next.distanceTo(other)),
          0.72,
          1.32,
        );
      else {
        angle = clamp(angle + (old.x - next.x) * 0.004, -0.68, 0.68);
        pitch = clamp(pitch + (next.y - old.y) * 0.004, -0.12, 0.42);
      }
      dirty = true;
      old.copy(next);
    },
    options,
  );
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      dirty = true;
      zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.72, 1.32);
    },
    { ...options, passive: false },
  );
  function resize() {
    dirty = true;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    camera.aspect = width / Math.max(1, height) || 1;
    camera.updateProjectionMatrix();
    const portrait = width <= 720;
    camera.projectionMatrix.elements[8] = portrait
      ? 0
      : -Math.min(0.56, 530 / width);
    camera.projectionMatrix.elements[9] = portrait ? -0.57 : -0.055;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    u.quality.value = ratio;
    const scale = Math.min(
      devicePixelRatio,
      ratio,
      Math.sqrt(3200000 / Math.max(1, width * height)),
    );
    const W = Math.max(1, Math.floor(width * scale)),
      H = Math.max(1, Math.floor(height * scale));
    renderer.setSize(W, H, false);
    frame.samples = ratio < 0.8 ? 0 : 2;
    frame.setSize(W, H);
    previous.dispose();
    previous.image.width = W;
    previous.image.height = H;
    previous.needsUpdate = true;
    u.fade.value = 1;
    elapsed = 10;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const aim = new T.Vector3(),
    target = new T.Vector3();
  // Keep the last composited frame available even when a replay interrupts a dissolve.
  function tick(now: number) {
    const delta = Math.max(0, (now - last) / 1000);
    const dt = Math.min(delta, 0.1);
    last = now;
    const props = read(),
      { phase, year, beat, vitals } = props,
      still = reduced.matches;
    if (
      still &&
      elapsed >= duration &&
      key === beat + phase + worldKey &&
      lastProps === props &&
      !pointers.size &&
      !dirty
    )
      return;
    dirty = false;
    const next =
      lastProps === props
        ? worldKey
        : JSON.stringify([props.world, Boolean(props.stage)]);
    const staged =
      lastProps === props ? stageKey : (JSON.stringify(props.stage) ?? "");
    lastProps = props;
    const id = beat + phase + next;
    const changed = key !== id;
    if (changed) {
      if (!first) {
        // Redraw into the cleared back buffer only when a new transition begins.
        renderer.render(quad, screen);
        renderer.copyFramebufferToTexture(previous);
      }
      duration = still
        ? 0.15
        : phase === "flash"
          ? 0.23
          : phase === "ending"
            ? 1.9
            : 1.15;
      elapsed = first ? duration : 0;
      key = id;
      if (next !== worldKey) {
        const prior = art;
        art = props.world
          ? compose(
              props.world,
              world?.biome === props.world.biome ? prior?.scene : undefined,
              !!props.stage,
            )
          : undefined;
        if (
          art &&
          prior &&
          world &&
          props.world &&
          world.biome === props.world.biome &&
          !still
        ) {
          // Grow matching structures from the previous skyline while the light dissolves.
          const old = world.prosperity;
          const factor = clamp(
            (old + 45) / (props.world.prosperity + 45),
            0.55,
            1.5,
          );
          art.scene.children.forEach((m) => {
            if (m.name.startsWith("skyline")) m.userData.growth = factor;
          });
        }
        prior?.dispose();
        worldKey = next;
      }
      world = props.world;
    }
    if (art && props.stage && (changed || stageKey !== staged)) {
      actors.set(
        art.scene,
        props.stage,
        props.base ?? props.stage,
        beat,
        now / 1000,
      );
      stageKey = staged;
    }
    if (!changed) elapsed += delta;
    u.time.value += still ? 0 : dt;
    const t = u.time.value,
      fade = T.MathUtils.smoothstep(elapsed, 0, duration);
    u.fade.value =
      props.stage && phase !== "ending"
        ? T.MathUtils.smoothstep(elapsed, 0, 0.24)
        : fade;
    u.end.value = +(phase === "ending");
    u.spectral.value = +(phase === "flash");
    u.forming.value = world
      ? phase === "forming" && !props.stage
        ? 0.67
        : 0
      : 1;
    const mood = world?.mood ?? "calm";
    u.energy.value =
      (0.68 + vitals.health * 0.003 + vitals.joy * 0.0015) *
      {
        somber: 0.6,
        chaotic: 1.32,
        joyful: 1.24,
        hopeful: 1.1,
        tense: 0.87,
        eerie: 0.78,
        calm: 0.97,
        triumphant: 1.22,
      }[mood];
    u.tint.value.fromArray(
      mood === "eerie" || mood === "somber"
        ? ([0.8, 0.96, 1.08] as const)
        : mood === "tense" || mood === "chaotic"
          ? ([1.12, 0.87, 0.85] as const)
          : ([1, 1, 1] as const),
    );
    renderer.shadowMap.autoUpdate = ratio >= 0.8;
    renderer.shadowMap.needsUpdate = changed || fade < 1 || first;
    renderer.setRenderTarget(frame);
    if (art && world) {
      const [dist, height] = {
        street: [12, 2.1],
        close: [9, 2.8],
        wide: [16, 5.6],
        aerial: [19, 16],
      }[world.shot];
      const ending = phase === "ending" && !still;
      const focal = world.landmarks[0],
        tall = [
          "tower",
          "rocket",
          "temple",
          "ruin",
          "office",
          "apartment",
        ].includes(focal.kind);
      const size = Math.max(1, focal.scale * (tall ? 1.22 : 1));
      const wide = ["stadium", "bridge", "aircraft"].includes(focal.kind);
      const orbit =
        angle + (still ? 0 : 0.095 * Math.sin(0.14 * t + year)) + 0.19;
      const distance = Math.min(
        85,
        Math.max(dist, wide ? 17 : tall ? 13 : 9) *
          zoom *
          size *
          Math.max(1, Math.min(2.8, (wide ? 1.2 : 0.82) / camera.aspect)) *
          (ending
            ? 1.65
            : phase === "outcome" && !still
              ? 1 + 0.21 * (1 - fade)
              : 1),
      );
      target.set(
        Math.sin(orbit) * distance,
        Math.max(1.3, height * size + pitch * distance + (ending ? 8 : 0)),
        Math.cos(orbit) * distance,
      );
      const speed =
        first || still || (changed && phase !== "ending")
          ? 1
          : 1 - Math.exp(-dt * (phase === "flash" ? 14 : ending ? 1.45 : 4));
      if (props.stage) {
        const shot = props.stage.shot;
        const range =
          { close: 5.55, street: 6.6, wide: 8, aerial: 9 }[shot] *
          zoom *
          Math.max(
            1,
            (props.stage.actors.length >= 4 ? 1.04 : 0.91) / camera.aspect,
          ) *
          (props.stage.actors.length >= 4 ? 1.25 : 1) *
          (ending ? 1.8 : 1);
        target
          .set(
            Math.sin(orbit) * range,
            (shot === "aerial" ? 8 : shot === "wide" ? 3.65 : 2.44) +
              pitch * range,
            Math.cos(orbit) * range,
          )
          .add(actors.focus);
        target.y -= 1;
        actors.update(t, now / 1000, still);
      }
      camera.position.lerp(target, speed);
      aim.lerp(
        props.stage
          ? actors.focus
          : target.set(0, (tall ? 2.9 : 1.45) * size, -1),
        speed,
      );
      camera.lookAt(aim);
      art.scene.children.forEach((m) => {
        if (m.userData.growth)
          m.scale.y = T.MathUtils.lerp(m.userData.growth, 1, fade);
      });
      art.update(t, still ? 0 : dt, ratio, still ? 1 : fade);
      if (props.stage)
        actors.project(camera, canvas.clientWidth, canvas.clientHeight);
      renderer.render(art.scene, camera);
    } else renderer.clear();
    renderer.setRenderTarget(null);
    renderer.render(quad, screen);

    if (
      props.stage &&
      actors.group.children.some(
        (child) => child.visible && child.scale.y > 0.1,
      ) &&
      canvas.dataset.visibleYear !== String(year)
    ) {
      canvas.dataset.visibleYear = String(year);
      performance.mark("realm-visible-" + year);
    }
    first = false;
    total += delta;
    frames++;
    if (total > 2) {
      const fps = frames / total,
        updated = clamp(
          ratio + (fps < 24 ? -0.4 : fps < 46 ? -0.15 : fps > 56 ? 0.1 : 0),
          0.6,
          1.5,
        );
      if (updated !== ratio && fade === 1) {
        ratio = updated;
        resize();
      }
      frames = 0;
      total = 0;
    }
  }
  renderer.setAnimationLoop(tick);
  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    signal.abort();
    actors.dispose();
    art?.dispose();
    quad.geometry.dispose();
    quad.material.dispose();
    previous.dispose();
    frame.dispose();
    renderer.dispose();
  };
}
export default function Realm(props: RealmProps) {
  const ref = useRef<HTMLCanvasElement>(null),
    current = useRef(props);
  useEffect(() => {
    current.current = props;
  }, [props]);
  useEffect(() => {
    const canvas = ref.current!;
    let dispose: (() => void) | undefined;
    function init() {
      try {
        const gl = canvas.getContext("webgl2", { alpha: false });
        if (!gl) return;
        dispose = start(canvas, gl, () => current.current);
        canvas.style.opacity = "1";
      } catch {
        canvas.style.opacity = "0";
      }
    }
    function lost(e: Event) {
      e.preventDefault();
      canvas.style.opacity = "0";
      dispose?.();
      dispose = undefined;
    }
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", init);
    init();
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", init);
      dispose?.();
    };
  }, []);
  const [a, b, c] = props.world?.palette ?? ["#13152a", "#253556", "#75619b"];
  return (
    <div
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        background: `radial-gradient(ellipse at 32% 38%,${c}66,transparent 47%),linear-gradient(165deg,${a},${b} 65%,#090c17)`,
      }}
    >
      <canvas
        ref={ref}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          touchAction: "none",
          opacity: 0,
        }}
      />
    </div>
  );
}
