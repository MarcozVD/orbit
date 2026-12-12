/**
 * Orbit's mark as data: a centre dot, a ring around it and a small moon on the ring.
 * Pure on purpose: the WebGL hero samples particles from here and the static fallback
 * (no WebGL, reduced motion) prints the same shape as ASCII, so both always agree.
 */

export const GLYPHS = ["#", "+", "*", "0", ":", "·", "=", "%"] as const;

/** Geometry in scene units (the camera frames about ±4 units vertically). */
export const MARK = {
  core: 1.2,
  ring: 2.7,
  tube: 0.07,
  moon: 0.3,
  /** Ring tilt: lean it back and turn it, like the app icon. */
  tiltX: -1.08,
  tiltZ: -0.46,
} as const;

export type Part = 0 | 1 | 2 | 3; // core, ring, moon, dust

export interface Particles {
  count: number;
  /** Where each particle sits in the finished mark (moon: offset from the moon's centre). */
  target: Float32Array;
  /** Where it comes from and where it flies when the mark breaks apart. */
  scatter: Float32Array;
  glyph: Float32Array;
  seed: Float32Array;
  part: Float32Array;
}

/** Small deterministic PRNG so the mark is identical on every load (and testable). */
export function rng(seed = 7): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rotates a point by the ring tilt (X then Z), the same matrix the shader uses. */
export function tilt([x, y, z]: [number, number, number]): [number, number, number] {
  const cx = Math.cos(MARK.tiltX);
  const sx = Math.sin(MARK.tiltX);
  const y1 = y * cx - z * sx;
  const z1 = y * sx + z * cx;
  const cz = Math.cos(MARK.tiltZ);
  const sz = Math.sin(MARK.tiltZ);
  return [x * cz - y1 * sz, x * sz + y1 * cz, z1];
}

/** Share of particles per part; dust is the loose field around the mark. */
const SHARE: Record<Part, number> = { 0: 0.36, 1: 0.4, 2: 0.06, 3: 0.18 };

export function sampleMark(count: number, random: () => number = rng()): Particles {
  const n = Math.max(16, Math.floor(count));
  const out: Particles = {
    count: n,
    target: new Float32Array(n * 3),
    scatter: new Float32Array(n * 3),
    glyph: new Float32Array(n),
    seed: new Float32Array(n),
    part: new Float32Array(n),
  };
  const bounds = [SHARE[0], SHARE[0] + SHARE[1], SHARE[0] + SHARE[1] + SHARE[2]].map((s) => Math.floor(s * n));
  for (let i = 0; i < n; i++) {
    const part: Part = i < bounds[0]! ? 0 : i < bounds[1]! ? 1 : i < bounds[2]! ? 2 : 3;
    let p: [number, number, number];
    if (part === 0) p = inBall(random, MARK.core, 0.82);
    else if (part === 1) {
      const a = random() * Math.PI * 2;
      const r = MARK.ring + (random() - 0.5) * MARK.tube * 2;
      p = tilt([Math.cos(a) * r, Math.sin(a) * r, (random() - 0.5) * MARK.tube * 2]);
    } else if (part === 2) p = inBall(random, MARK.moon, 0.7);
    else {
      // Dust: a wide, flat field behind the mark, denser near the middle.
      const a = random() * Math.PI * 2;
      const r = 3.4 + Math.pow(random(), 0.7) * 6.5;
      p = [Math.cos(a) * r * 1.6, Math.sin(a) * r * 0.7, -2 - random() * 5];
    }
    out.target.set(p, i * 3);
    // Scatter: a big shell, pushed towards the camera so breaking apart flies past the viewer.
    const u = random() * 2 - 1;
    const t = random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const far = 7 + random() * 9;
    out.scatter.set([s * Math.cos(t) * far * 1.5, s * Math.sin(t) * far * 0.8, u * far * 0.6 + 2], i * 3);
    out.glyph[i] = Math.floor(random() * GLYPHS.length);
    out.seed[i] = random();
    out.part[i] = part;
  }
  shuffle(out, random);
  return out;
}

/**
 * Shuffles particles in place so that any prefix holds every part in proportion: the hero draws
 * only the first N (adaptive to the machine) and the mark must still read at any N.
 */
function shuffle(p: Particles, random: () => number): void {
  for (let i = p.count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    for (const [arr, size] of [[p.target, 3], [p.scatter, 3], [p.glyph, 1], [p.seed, 1], [p.part, 1]] as const) {
      for (let k = 0; k < size; k++) {
        const a = i * size + k;
        const b = j * size + k;
        const t = arr[a]!;
        arr[a] = arr[b]!;
        arr[b] = t;
      }
    }
  }
}

/** A point in a ball, biased to the surface by `shell` (0 uniform, 1 surface only). */
function inBall(random: () => number, radius: number, shell: number): [number, number, number] {
  const u = random() * 2 - 1;
  const t = random() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  const r = radius * (shell + (1 - shell) * Math.cbrt(random()));
  return [s * Math.cos(t) * r, s * Math.sin(t) * r, u * r];
}

/**
 * The mark printed as ASCII for the static fallback: `cols`×`rows` characters, centre dot as
 * dense glyphs, the ring as a lighter line and the moon at `moonAngle` (radians) on the ring.
 * Character cells are about twice as tall as wide, hence the 0.5 aspect.
 */
export function asciiMark(cols = 64, rows = 28, moonAngle = -0.5): string {
  const grid: string[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => " "));
  const scale = Math.min(cols * 0.5, rows) / (MARK.ring * 2 + 1.2);
  const put = (x: number, y: number, ch: string) => {
    const c = Math.round(cols / 2 + x * scale * 2);
    const r = Math.round(rows / 2 - y * scale);
    if (r >= 0 && r < rows && c >= 0 && c < cols) grid[r]![c] = ch;
  };
  for (let a = 0; a < Math.PI * 2; a += 0.012) {
    const [x, y, z] = tilt([Math.cos(a) * MARK.ring, Math.sin(a) * MARK.ring, 0]);
    // The far half of the ring passes behind the core.
    if (z < 0 && Math.hypot(x, y) < MARK.core * 1.05) continue;
    put(x, y, z >= 0 ? "=" : "·");
  }
  const drawCore = () => {
    for (let y = -MARK.core; y <= MARK.core; y += 0.5 / scale) {
      for (let x = -MARK.core; x <= MARK.core; x += 0.25 / scale) {
        const d = Math.hypot(x, y) / MARK.core;
        if (d <= 1) put(x, y, d < 0.55 ? "#" : d < 0.85 ? "%" : "+");
      }
    }
  };
  const [mx, my, mz] = tilt([Math.cos(moonAngle) * MARK.ring, Math.sin(moonAngle) * MARK.ring, 0]);
  const drawMoon = () => {
    for (let y = -MARK.moon; y <= MARK.moon; y += 0.5 / scale) {
      for (let x = -MARK.moon; x <= MARK.moon; x += 0.25 / scale) {
        if (Math.hypot(x, y) <= MARK.moon) put(mx + x, my + y, "0");
      }
    }
  };
  // On the far half of its orbit the moon passes behind the core; in front, over it.
  if (mz < 0) {
    drawMoon();
    drawCore();
  } else {
    drawCore();
    drawMoon();
  }
  return grid.map((row) => row.join("").replace(/\s+$/, "")).join("\n");
}
