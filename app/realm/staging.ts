import * as T from "three";
import { layout, type Stage } from "../../lib/stage";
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
  const animations: ((t: number, progress: number) => void)[] = [];
  const focus = new T.Vector3();
  let span = 0,
    birth = 0;
  function set(scene: T.Scene, stage: Stage, now: number) {
    const boxes = layout(stage);
    birth = now;
    const near = [...boxes.values()].filter((b) => b.z >= -3.3);
    const left = Math.min(...near.map((b) => b.x - b.w / 2)),
      right = Math.max(...near.map((b) => b.x + b.w / 2));
    focus.set((left + right) / 2, 1.08, 0.6);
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
      if (actor) {
        const figure = kit.person(actor);
        figure.root.scale.setScalar(b.h / 1.94);
        holder.add(figure.root);
        animations.push(figure.animate);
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
            b.y + b.h + (actor.action === "sit" ? 0.11 : 0.27),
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
      fit(root);
      holder.add(root);
      if ((!hinge || !prop.state) && !stage.prefabs.some((f) => f.id === id))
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
        animate(t, still ? 1 : T.MathUtils.smoothstep(now - birth, 0, 0.35));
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
      kit.dispose();
    },
  };
}
