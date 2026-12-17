import * as T from "three";
import { layout, seatedDrop, type Stage } from "../../lib/stage";
import { matchNoun } from "../../lib/catalog";
import { declutter } from "../../lib/labels";
import { furniture } from "./assets";
import { workshop } from "./models";

export function staging(container: HTMLElement, redraw: () => void) {
  const assets = furniture(redraw);
  // Keep type at native CSS resolution, outside reflections and color grading.
  const overlay = document.createElement("div");
  overlay.style.cssText =
    "position:absolute;inset:0;pointer-events:none;overflow:hidden";
  container.append(overlay);
  const labels: { tag: HTMLElement; point: T.Vector3; priority: number }[] = [];
  const kit = workshop(),
    group = new T.Group();
  const animations: ((t: number, progress: number, still: boolean) => void)[] =
    [];
  // A soft contact patch keeps feet and furniture grounded even when the
  // directional light is blocked by an interior ceiling.
  const contact = new T.PlaneGeometry(1, 1);
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv;
      void main(){ vec2 d=2.*vUv-1.;
        float strength=max(0.,1.-dot(d,d));
        gl_FragColor=vec4(.015,.012,.026,.43*strength*strength); }`,
  });
  const focus = new T.Vector3();
  let span = 0,
    birth = 0;
  function set(scene: T.Scene, stage: Stage, now: number) {
    const boxes = layout(stage);
    const hands = new Map<string, T.Bone>();
    birth = now;
    const near = [...boxes.values()].filter((b) => b.z >= -3.3);
    const left = Math.min(...near.map((b) => b.x - b.w / 2)),
      right = Math.max(...near.map((b) => b.x + b.w / 2));
    const front = Math.max(...near.map((b) => b.z + b.d / 2));
    focus.set((left + right) / 2, 1.08, Math.max(0.6, front - 1.28));
    span = right - left;
    labels.length = animations.length = 0;
    overlay.replaceChildren();
    group.clear();
    scene.add(group);
    // Install the solved arrangement atomically. Sliding between two valid
    // layouts can move through people or detach an item from its support.
    for (const [id, b] of boxes) {
      const holder = new T.Group();
      holder.position.set(b.x, b.y, b.z);
      holder.rotation.y = b.yaw;
      group.add(holder);
      const actor = stage.actors.find((a) => a.id === id);
      if (
        !b.seatFor &&
        b.y === boxes.get("you")!.y &&
        !stage.actors.some((a) => a.holding === id)
      ) {
        const shadow = new T.Mesh(contact, shade);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.006;
        if (actor) shadow.scale.set(1.1, 0.9, 1);
        else shadow.scale.set(b.w * 1.54, b.d * 1.65, 1);
        holder.add(shadow);
      }
      if (actor) {
        const hasSeat = near.some((q) => q.seatFor === id);
        const targetProp =
          stage.props.find((p) => p.id === actor.target) ??
          (["work", "sit"].includes(actor.action)
            ? stage.props.find(
                (p) =>
                  matchNoun(p.noun, p.category, p.catalog).model === "laptop" &&
                  stage.props.some((d) => d.id === p.anchor && d.anchor === id),
              )
            : undefined);
        const destination = boxes.get(actor.target || targetProp?.id || "");
        const instrument =
          targetProp &&
          matchNoun(targetProp.noun, targetProp.category, targetProp.catalog)
            .model;
        const piano = instrument === "piano";
        const typing =
          (piano || instrument === "laptop") &&
          destination === boxes.get(targetProp!.id);
        const target = destination
          ? new T.Vector3(
              destination.x - b.x,
              destination.y -
                b.y +
                destination.h * (piano ? 0.66 : typing ? 0.24 : 0.76),
              destination.z -
                b.z +
                destination.d * (piano ? 0.37 : typing ? -0.12 : 0),
            )
              .applyAxisAngle(new T.Vector3(0, 1, 0), -b.yaw)
              .multiplyScalar(1.94 / b.h)
          : undefined;
        const figure = kit.person(actor, hasSeat, target, typing);
        figure.root.scale.setScalar(b.h / 1.94);
        holder.add(figure.root);
        animations.push(figure.animate);
        if (actor.holding) hands.set(actor.holding, figure.palm);
        const tag = document.createElement("span");
        tag.textContent = id === "you" ? "You" : id;
        tag.style.cssText =
          "position:absolute;white-space:nowrap;max-width:200px;overflow:hidden;text-overflow:ellipsis;border-radius:14px;padding:4px 10px;font:600 14px/18px system-ui;color:white;background:" +
          (id === "you" ? "#125459" : "#161b28ed");
        overlay.append(tag);
        labels.push({
          tag,
          point: new T.Vector3(
            b.x,
            b.y +
              b.h +
              0.27 -
              (actor.action === "sit" ? (seatedDrop * b.h) / 1.94 : 0),
            b.z,
          ),
          priority: id === "you" ? 4 : 2,
        });
        continue;
      }
      const prop = stage.props.find((p) => p.id === id)!;
      const { root, hinge } = kit.model(prop, stage);
      if (hinge && /open|ajar|unfold/i.test(prop.state ?? ""))
        hinge.rotation.y = 1.16;
      function fit(model: T.Group) {
        const bounds = new T.Box3().setFromObject(model, true);
        const size = bounds.getSize(new T.Vector3()),
          center = bounds.getCenter(new T.Vector3());
        model.scale.set(b.w / size.x, b.h / size.y, b.d / size.z);
        model.position
          .set(-center.x, -bounds.min.y, -center.z)
          .multiply(model.scale);
      }
      if (b.flat) {
        // Rotate the geometry before fitting so page faces point upwards.
        const pages = new T.Group();
        pages.add(...root.children.slice());
        pages.rotation.x = -Math.PI / 2;
        root.add(pages);
      }
      fit(root);
      holder.add(root);
      // Props are laid out after the cast. Mount handheld models in wrist
      // space so a greeting or a step cannot leave the object behind.
      const hand = hands.get(id);
      const model = matchNoun(prop.noun, prop.category, prop.catalog).model;
      if (
        model === "unknown" &&
        !stage.prefabs.some((f) => f.id === id && f.parts.length)
      ) {
        const tag = document.createElement("span");
        tag.textContent = prop.noun;
        tag.style.cssText =
          "position:absolute;white-space:nowrap;max-width:160px;overflow:hidden;text-overflow:ellipsis;border-radius:6px;padding:3px 7px;font:12px system-ui;color:white;background:#191721dc";
        overlay.append(tag);
        labels.push({
          tag,
          point: new T.Vector3(b.x, b.y + b.h + 0.14, b.z),
          priority: 1,
        });
      }
      if (hand && model !== "rake") {
        const unit = boxes.get(prop.anchor!)!.h / 1.94;
        hand.add(holder);
        holder.rotation.set(0, 0, 0);
        holder.scale.setScalar(1 / unit);
        holder.position.set(
          model === "mug" ? (-b.w * 0.36) / unit : 0,
          (-b.h * 0.5) / unit,
          model === "unknown"
            ? (b.d * 0.44) / unit
            : model === "book" || model === "letter"
              ? 0.075
              : 0,
        );
      }
      if (
        !b.seatFor &&
        !b.flat &&
        (!hinge || !prop.state) &&
        !stage.prefabs.some((f) => f.id === id)
      )
        void assets.replace(prop, root, fit);
    }
  }
  return {
    focus,
    set,
    group,
    overlay,
    get span() {
      return span;
    },
    update(t: number, now: number, still: boolean) {
      for (const animate of animations)
        animate(
          t,
          still ? 1 : T.MathUtils.smoothstep(now - birth, 0, 0.35),
          still,
        );
    },
    project(camera: T.PerspectiveCamera, width: number, height: number) {
      camera.updateMatrixWorld();
      const boxes = labels.map(({ point, tag, priority }) => {
        const pos = point.clone().project(camera);
        return {
          x: pos.z > 1 ? -9999 : Math.round(((pos.x + 1) * width) / 2),
          y: Math.round(((1 - pos.y) * height) / 2),
          w: tag.offsetWidth,
          h: tag.offsetHeight,
          priority,
        };
      });
      const offsets = declutter(boxes, width, height);
      labels.forEach(({ tag }, i) => {
        const { x, y, w, h } = boxes[i];
        tag.style.visibility = offsets.has(i) ? "visible" : "hidden";
        tag.style.transform = `translate(${Math.round(x - w / 2)}px,${Math.round(y - h / 2) + (offsets.get(i) ?? 0)}px)`;
      });
    },
    dispose() {
      overlay.remove();
      assets.dispose();
      contact.dispose();
      shade.dispose();
      kit.dispose();
    },
  };
}
