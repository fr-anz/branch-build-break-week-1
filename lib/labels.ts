export type Tag = {
  x: number;
  y: number;
  w: number;
  h: number;
  priority: number;
};
// Highest priority first. Keep each label near its owner or omit it.
export function declutter(tags: Tag[], width: number, height: number) {
  const placed: Tag[] = [];
  const offsets = new Map<number, number>();
  for (const [index, tag] of [...tags.entries()].sort(
    (a, b) => b[1].priority - a[1].priority,
  )) {
    if (tag.x < tag.w / 2 || tag.x > width - tag.w / 2) continue;
    for (const dy of tag.priority >= 2 ? [0, -tag.h - 5, tag.h + 5] : [0]) {
      const y = tag.y + dy;
      if (tag.x - tag.w / 2 < 68 && y - tag.h / 2 < 68) continue;
      if (y < tag.h / 2 || y > height - tag.h / 2) continue;
      if (
        placed.some(
          (b) =>
            Math.abs(b.x - tag.x) < (b.w + tag.w) / 2 + 4 &&
            Math.abs(b.y - y) < (b.h + tag.h) / 2 + 4,
        )
      )
        continue;
      placed.push({ ...tag, y });
      offsets.set(index, dy);
      break;
    }
  }
  return offsets;
}
