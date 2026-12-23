import path from "node:path";
import sharp from "sharp";

const SIZE = 512;
const OUTPUT_PATH = path.resolve("public/home/plaster.webp");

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
  for (let i = 0; i < grid.length; i++) {
    grid[i] = rand();
  }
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
  const nx0 = n00 + (n10 - n00) * fx;
  const nx1 = n01 + (n11 - n01) * fx;
  return nx0 + (nx1 - nx0) * fy;
}

async function run() {
  const rand = mulberry32(841923);

  // Seamless multi-octave periodic noise for soft limewash plaster clouds.
  const octaves = [
    { period: 3, weight: 0.34 },
    { period: 6, weight: 0.25 },
    { period: 12, weight: 0.17 },
    { period: 24, weight: 0.11 },
    { period: 48, weight: 0.08 },
    { period: 96, weight: 0.05 },
  ].map((o) => ({ ...o, grid: makePeriodicNoiseGrid(o.period, rand) }));

  // Soft wide brush wash (stretched gently along x & slightly angled).
  const brushA = makePeriodicNoiseGrid(4, rand);
  const brushB = makePeriodicNoiseGrid(12, rand);
  const chalk = makePeriodicNoiseGrid(160, rand);

  const raw = Buffer.alloc(SIZE * SIZE * 3);

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const v = y / SIZE;

      // Very soft periodic domain warp for hand-applied limewash character.
      const warpX =
        Math.sin(v * Math.PI * 2 * 2) * 0.03 +
        Math.cos(u * Math.PI * 2 * 2) * 0.015;
      const warpY =
        Math.cos(u * Math.PI * 2 * 2) * 0.025 +
        Math.sin(v * Math.PI * 2 * 3) * 0.012;

      let value = 0;
      for (const oct of octaves) {
        value +=
          samplePeriodic(
            oct.grid,
            oct.period,
            (u + warpX) * oct.period,
            (v + warpY) * oct.period
          ) * oct.weight;
      }

      const washA = samplePeriodic(
        brushA,
        4,
        (u + v * 0.25) * 4,
        v * 4 * 0.75
      );
      const washB = samplePeriodic(
        brushB,
        12,
        u * 12 * 0.5,
        v * 12 * 1.5
      );
      const fine = samplePeriodic(chalk, 160, u * 160, v * 160);

      // Subtle mineral grain and bright chalky floor so text contrast stays high.
      const combined = value * 0.56 + washA * 0.18 + washB * 0.12 + fine * 0.14;
      const grain = (rand() - 0.5) * 0.018;
      const speck = rand() > 0.9975 ? -0.045 : 0;

      const lum = Math.max(0.84, Math.min(1.0, 0.94 + (combined - 0.5) * 0.22 + grain + speck));

      const idx = (y * SIZE + x) * 3;
      raw[idx] = Math.round(lum * 255);
      raw[idx + 1] = Math.round(lum * 253);
      raw[idx + 2] = Math.round(lum * 248);
    }
  }

  const info = await sharp(raw, {
    raw: { width: SIZE, height: SIZE, channels: 3 },
  })
    .webp({ quality: 76, effort: 6 })
    .toFile(OUTPUT_PATH);

  const kb = (info.size / 1024).toFixed(1);
  console.log(`Generated ${OUTPUT_PATH} (${info.width}x${info.height}, ${kb} KB)`);
  if (info.size > 60 * 1024) {
    throw new Error(`Texture exceeds 60 KB limit: ${kb} KB`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
