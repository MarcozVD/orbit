import { MARK, rng, type Particles } from "../lib/orbit-shape.ts";

// Give each character a distinct cell on a curved sheet. Shuffle the cells so reducing
// the draw range on slow GPUs thins the whole surface instead of cutting off rows.
export function layoutOrb(data: Particles) {
  const random = rng(29);
  for (const part of [0, 1, 2]) {
    const indices: number[] = [];
    data.part.forEach((value, index) => {
      if (value === part) indices.push(index);
    });
    const count = indices.length;
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    if (part === 1) {
      // Angle, stream offset and phase in the orbit's own coordinate system.
      indices.forEach((index, i) => {
        const angle = (i * .61803398875 % 1) * Math.PI * 2;
        data.target.set([angle, i / count - .5, random()], index * 3);
      });
      continue;
    }

    const cells: [number, number][] = [];
    const size = Math.ceil(Math.sqrt(count));
    for (let row = -size; row <= size; row++) {
      for (let col = -size; col <= size; col++) cells.push([col * .78, row]);
    }
    cells.sort(([x, y], [a, b]) => x*x + y*y - a*a - b*b);
    const radius = part === 0 ? MARK.core : MARK.moon;
    const scale = radius / Math.hypot(...cells[count - 1]);
    indices.forEach((index, i) => {
      const x = cells[i][0] * scale;
      const y = cells[i][1] * scale;
      const z = Math.sqrt(Math.max(0, radius * radius - x*x - y*y));
      data.target.set([x, y, z], index * 3);
    });
  }
}
