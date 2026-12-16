import * as T from "three";
import type { Prop } from "../../lib/stage";
import { matchNoun } from "../../lib/catalog";

function asset(p: Prop) {
  const { model } = matchNoun(p.noun, p.category, p.catalog);
  if (/\b(lamp|floor light)$/i.test(p.noun)) return "lamp_standing";
  if (/\b(shelf|bookshelf|bookcase)$/i.test(p.noun))
    return "shelf_B_large_decorated";
  if (/\b(cactus|succulent)$/i.test(p.noun)) return "cactus_medium_A";
  if (/\b(sofa|couch)$/i.test(p.noun)) return "couch_pillows";
  if (model === "chair") return "chair_A";
  if (model === "bed") return "bed_single_A";
  if (model === "table") return "table_medium_long";
  if (model === "book" && /\b(book|novel|textbook)$/i.test(p.noun))
    return "book_single";
}

export function furniture(redraw: () => void) {
  const cache = new Map<string, Promise<T.Group>>();
  let closed = false;
  return {
    async replace(p: Prop, root: T.Group, fit: (model: T.Group) => void) {
      const name = asset(p);
      if (!name) return;
      try {
        let request = cache.get(name);
        if (!request) {
          request = import("three/examples/jsm/loaders/GLTFLoader.js").then(
            async ({ GLTFLoader }) =>
              (await new GLTFLoader().loadAsync("/realm/" + name + ".glb"))
                .scene,
          );
          cache.set(name, request);
        }
        const model = await request;
        if (closed || !root.parent?.parent) return;
        const clone = model.clone();
        clone.traverse((mesh) => {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        });
        fit(clone);
        root.parent.add(clone);
        root.removeFromParent();
        redraw();
      } catch {
        /* Keep the procedural model on network or decode failures. */
      }
    },
    dispose() {
      closed = true;
      for (const item of cache.values())
        void item
          .then((root) =>
            root.traverse((obj) => {
              if (obj instanceof T.Mesh) {
                obj.geometry.dispose();
                for (const mat of [obj.material].flat()) {
                  mat.map?.dispose();
                  mat.dispose();
                }
              }
            }),
          )
          .catch(() => {});
      cache.clear();
    },
  };
}
