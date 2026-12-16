import * as T from "three";
import { layout, type Stage } from "../../lib/stage";
import { declutter } from "../../lib/labels";
import { furniture } from "./assets";
import { workshop } from "./models";

export function staging(redraw: () => void) {
  const assets = furniture(redraw);
  const labels: { tag: T.Sprite; priority: number }[] = [];
  const kit = workshop(),
    group = new T.Group();
  let animations: ((t: number, now: number, still: boolean) => void)[] = [];
  let previous = new Map<string, number>(),
    beat = "";
  const focus = new T.Vector3();
  function set(
    scene: T.Scene,
    stage: Stage,
    base: Stage,
    beatId: string,
    now: number,
  ) {
    const from = layout(base),
      to = layout(stage);
    const diff = base !== stage;
    const focal = to.get(stage.focal) ?? to.get("you")!;
    focus.set(
      T.MathUtils.clamp(focal.x * 0.65, -2.5, 2.5),
      Math.min(1.65, 1.05 + focal.h * 0.12),
      Math.min(0.75, focal.z * 0.35),
    );
    if (stage.actors.length >= 4) {
      const xs = stage.actors.map((a) => to.get(a.id)!.x);
      focus.x = T.MathUtils.lerp(
        focus.x,
        (Math.min(...xs) + Math.max(...xs)) / 2,
        0.75,
      );
    }
    labels.length = 0;
    group.clear();
    scene.add(group);
    animations = [];
    const births = new Map<string, number>();
    for (const [id, b] of new Map([...from, ...to])) {
      const target = to.get(id),
        source = from.get(id),
        gone = !target;
      const data = gone ? base : stage;
      const actor = data.actors.find((a) => a.id === id),
        prop = data.props.find((p) => p.id === id);
      const holder = new T.Group();
      group.add(holder);
      const birth =
        (!diff && beat.split("-")[0] === beatId.split("-")[0]
          ? previous.get(id)
          : undefined) ?? now;
      births.set(id, birth);
      let animate: ((t: number, progress: number) => void) | undefined;
      if (actor) {
        const figure = kit.person(actor);
        animate = figure.animate;
        holder.add(figure.root);
        figure.root.scale.setScalar(b.h / 1.94);
        const tag = kit.label(
          holder,
          id === "you" ? "You" : id,
          b.h + 0.27,
          id === "you",
          0.56,
        );
        labels.push({ tag, priority: id === "you" ? 4 : 2 });
      } else if (prop) {
        const { root, needsLabel, hinge } = kit.model(prop, data);
        if (hinge) {
          const opened = (state?: string) =>
            /open|ajar|unfold/i.test(state ?? "") ? 1.16 : 0;
          const before = opened(base.props.find((p) => p.id === id)?.state),
            after = opened(prop.state);
          animate = (_, progress) => {
            hinge.rotation.y = T.MathUtils.lerp(before, after, progress);
          };
        }
        function fit(root: T.Group) {
          const bounds = new T.Box3().setFromObject(root),
            size = bounds.getSize(new T.Vector3()),
            center = bounds.getCenter(new T.Vector3());
          root.scale.set(b.w / size.x, b.h / size.y, b.d / size.z);
          root.position
            .set(-center.x, -bounds.min.y, -center.z)
            .multiply(root.scale);
        }
        fit(root);
        holder.add(root);
        if ((!hinge || !prop.state) && !data.prefabs.some((f) => f.id === id))
          void assets.replace(prop, root, fit);
        const token = id === stage.token;
        if (
          token ||
          (needsLabel && id === stage.focal) ||
          (diff &&
            prop.state &&
            base.props.find((p) => p.id === id)?.state !== prop.state)
        ) {
          const caption = [prop.noun, prop.state].filter(Boolean).join(" · ");
          const tag = kit.label(
            holder,
            caption,
            token && prop.relation === "held_by" ? -0.22 : b.h + 0.16,
            token,
            token ? 0.53 : 0.56,
          );
          labels.push({ tag, priority: token ? 3 : 1 });
          if (!token && needsLabel && b.h > 0.85) tag.position.y = b.h * 0.72;
        }
      }
      const drive =
        prop && /suv|car|truck|vehicle|bus|taxi|van|jet/i.test(prop.noun);

      animations.push((t, time, still) => {
        const progress = still
          ? 1
          : T.MathUtils.smoothstep(time - birth, 0, diff ? 1.18 : 0.76);
        const start = source ?? b;
        const grow = gone ? 1 - progress : !diff || !source ? progress : 1;
        holder.visible = grow > 0.001;
        holder.position.set(
          T.MathUtils.lerp(start.x, b.x, progress),
          T.MathUtils.lerp(start.y, b.y, progress),
          T.MathUtils.lerp(start.z, b.z, progress),
        );
        if (drive || actor) {
          if (gone || !source)
            holder.position.x +=
              (drive ? 9 : 4) * (gone ? progress : progress - 1);
        }
        holder.rotation.y = T.MathUtils.lerp(start.yaw, b.yaw, progress);
        holder.scale.set(
          T.MathUtils.lerp(start.w / b.w, 1, progress),
          grow * T.MathUtils.lerp(start.h / b.h, 1, progress),
          T.MathUtils.lerp(start.d / b.d, 1, progress),
        );
        if (!diff && !still) holder.position.y += (1 - progress) * 0.32;
        animate?.(
          t,
          diff &&
            (!actor ||
              actor.action !== base.actors.find((a) => a.id === id)?.action)
            ? Math.min(1, progress * 1.6)
            : 1,
        );
      });
    }
    previous = births;
    beat = beatId;
  }
  return {
    focus,
    set,
    group,
    update(t: number, now: number, still: boolean) {
      for (const animate of animations) animate(t, now, still);
    },
    project(camera: T.PerspectiveCamera, width: number, height: number) {
      camera.updateMatrixWorld();
      group.updateMatrixWorld();
      const boxes = labels.map(({ tag, priority }) => {
        const pos = new T.Vector3()
          .setFromMatrixPosition(tag.matrixWorld)
          .applyMatrix4(camera.matrixWorldInverse);
        const scale = new T.Vector3().setFromMatrixScale(tag.matrixWorld);
        const px =
          (height * camera.projectionMatrix.elements[5]) / (-2 * pos.z);
        pos.applyMatrix4(camera.projectionMatrix);
        return {
          x:
            pos.z > 1 || !tag.parent?.visible || scale.y < 0.08
              ? -9999
              : ((pos.x + 1) * width) / 2,
          y: ((1 - pos.y) * height) / 2,
          w: scale.x * px,
          h: scale.y * px,
          priority,
        };
      });
      const offsets = declutter(boxes, width, height);
      labels.forEach(({ tag }, i) => {
        tag.visible = offsets.has(i);
        tag.center.y = 0.5 + (offsets.get(i) ?? 0) / Math.max(1, boxes[i].h);
      });
    },
    dispose() {
      assets.dispose();
      kit.dispose();
    },
  };
}
