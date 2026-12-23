import path from "node:path";
import sharp from "sharp";

const OUT_DIR = path.resolve("public/home");
const GRAIN_SRC = path.resolve("docs/design/homepage/grain.webp");
const SIZE = 512;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePeriodicNoiseGrid(period, rand) {
  const grid = new Float32Array(period * period);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  return grid;
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function samplePeriodic(grid, period, x, y) {
  const x0 = ((Math.floor(x) % period) + period) % period;
  const y0 = ((Math.floor(y) % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const fx = fade(x - Math.floor(x));
  const fy = fade(y - Math.floor(y));
  const n00 = grid[y0 * period + x0];
  const n10 = grid[y0 * period + x1];
  const n01 = grid[y1 * period + x0];
  const n11 = grid[y1 * period + x1];
  return (n00 + (n10 - n00) * fx) * (1 - fy) + (n01 + (n11 - n01) * fx) * fy;
}

async function run() {
  // Crop 1:1 from approved cotton grain.webp so individual fibers stay crisp.
  const { data: grainData } = await sharp(GRAIN_SRC)
    .extract({ left: 160, top: 160, width: SIZE, height: SIZE })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Soft seamless limewash plaster map (0..1, centered near 0.5).
  const rand = mulberry32(841923);
  const octaves = [
    { period: 3, weight: 0.42 },
    { period: 6, weight: 0.28 },
    { period: 12, weight: 0.18 },
    { period: 24, weight: 0.12 },
  ].map((o) => ({ ...o, grid: makePeriodicNoiseGrid(o.period, rand) }));

  const plasterMap = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const v = y / SIZE;
      const wx = Math.sin(v * Math.PI * 2 * 2) * 0.025;
      const wy = Math.cos(u * Math.PI * 2 * 2) * 0.022;
      let val = 0;
      for (const o of octaves) {
        val += samplePeriodic(o.grid, o.period, (u + wx) * o.period, (v + wy) * o.period) * o.weight;
      }
      plasterMap[y * SIZE + x] = val;
    }
  }

  async function saveBaked(name, makePixel, quality) {
    const raw = Buffer.alloc(SIZE * SIZE * 3);
    for (let i = 0; i < SIZE * SIZE; i++) {
      // Real cotton grain ratio (approx 0.62..1.0, mean ~0.988).
      const gRatio = grainData[i] / 255;
      const p = plasterMap[i] - 0.5;
      const [r, gr, b] = makePixel(gRatio, p);
      raw[i * 3] = Math.max(0, Math.min(255, Math.round(r)));
      raw[i * 3 + 1] = Math.max(0, Math.min(255, Math.round(gr)));
      raw[i * 3 + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
    const outPath = path.join(OUT_DIR, name);
    const info = await sharp(raw, { raw: { width: SIZE, height: SIZE, channels: 3 } })
      .webp({ quality, effort: 6 })
      .toFile(outPath);
    const kb = (info.size / 1024).toFixed(1);
    console.log(`Generated public/home/${name} (${info.width}x${info.height}, ${kb} KB)`);
    if (info.size > 60 * 1024) {
      throw new Error(`${name} exceeds 60 KB limit: ${kb} KB`);
    }
  }

  // Warm cream cotton paper (replaces live background-blend-mode: multiply).
  await saveBaked(
    "paper-cream.webp",
    (g, p) => {
      const f = g * (1 + p * 0.025);
      return [253 * f, 250 * f, 241 * f];
    },
    88
  );

  // Clean sunny butter-yellow #fff0a5 with bright limewash plaster & cotton fibers (never greyish).
  await saveBaked(
    "paper-yellow.webp",
    (g, p) => {
      const glow = 1 + p * 0.045;
      return [
        255 * g,
        Math.min(255, 240 * g * glow),
        Math.min(255, 165 * g * (1 + p * 0.075)),
      ];
    },
    88
  );

  // Deep navy ink #102949 with delicate cotton paper texture baked in.
  await saveBaked(
    "paper-dark.webp",
    (g, p) => {
      const lift = (1 - g) * 0.72;
      const wash = p * 0.04;
      return [
        16 + lift * 90 + wash * 45,
        41 + lift * 95 + wash * 55,
        73 + lift * 105 + wash * 65,
      ];
    },
    88
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
