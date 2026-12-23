import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SOURCE_DIR = path.resolve("docs/design/homepage");
const OUTPUT_DIR = path.resolve("public/home");

/** @type {Array<{ file: string; widths: number[]; quality: number }>} */
const IMAGE_TARGETS = [
  { file: "mind.webp", widths: [480, 640], quality: 84 },
  { file: "lake.webp", widths: [640, 960, 1280], quality: 84 },
  { file: "sun.webp", widths: [480], quality: 84 },
  { file: "sign.webp", widths: [480, 720], quality: 84 },
  { file: "room.webp", widths: [480, 720], quality: 84 },
  { file: "valley.webp", widths: [640, 1080, 1440], quality: 84 },
];

async function generateHeardAssets() {
  const inputPath = path.join(SOURCE_DIR, "heard.webp");

  const { data, info } = await sharp(inputPath)
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Pure invert ONLY: preserve every single grey tone (0..255 -> 255..0) with
  // zero thresholding, sharpening, tracing, or contrast adjustment.
  const invertedGray = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < invertedGray.length; i++) {
    invertedGray[i] = 255 - data[i];
  }

  // Pure inverted grayscale luminance mask (full 1350x450, lossless).
  const maskOut = path.join(OUTPUT_DIR, "heard-mask.webp");
  const maskInfo = await sharp(invertedGray, {
    raw: { width: info.width, height: info.height, channels: 1 },
  })
    .webp({ lossless: true, effort: 6 })
    .toFile(maskOut);
  console.log(
    `Generated public/home/heard-mask.webp (${maskInfo.width}x${maskInfo.height}, ${(maskInfo.size / 1024).toFixed(1)} KB, lossless)`
  );

  // Bake exact theme brush ink (#164baa) with pure inverted grayscale as alpha.
  const rgba = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < invertedGray.length; i++) {
    const o = i * 4;
    rgba[o] = 0x16;
    rgba[o + 1] = 0x4b;
    rgba[o + 2] = 0xaa;
    rgba[o + 3] = invertedGray[i];
  }
  const brushOut = path.join(OUTPUT_DIR, "heard-brush.webp");
  const brushInfo = await sharp(rgba, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .webp({ alphaQuality: 100, quality: 92, effort: 6 })
    .toFile(brushOut);
  console.log(
    `Generated public/home/heard-brush.webp (${brushInfo.width}x${brushInfo.height}, ${(brushInfo.size / 1024).toFixed(1)} KB)`
  );
}

async function generateTalkingAlpha() {
  const inputPath = path.join(SOURCE_DIR, "talking.webp");
  const outPath = path.join(OUTPUT_DIR, "talking.webp");

  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const isBg = new Uint8Array(w * h);
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);

  // Match bright neutral white background pixels (keeps warm skin and blue shirt safe).
  function canFlood(i) {
    const o = i * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    return min >= 230 && max - min <= 18;
  }

  let qh = 0;
  let qt = 0;
  function pushSeed(x, y) {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const i = y * w + x;
    if (visited[i] || !canFlood(i)) return;
    visited[i] = 1;
    isBg[i] = 1;
    queue[qt++] = i;
  }

  // Flood from all four outer borders.
  for (let x = 0; x < w; x++) {
    pushSeed(x, 0);
    pushSeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushSeed(0, y);
    pushSeed(w - 1, y);
  }

  // Enclosed background holes: right swirl, chair seat/backrest gaps, and tangle loops.
  // White shirts, trousers, shoes, and warm skin stay fully opaque.
  const enclosedSeeds = [
    [635, 68], // right swirl loop
    [135, 297], // man's chair under-seat triangle
    [814, 296], // woman's chair under-seat triangle
    [94, 168], // man's chair backrest top gap
    [94, 198], // man's chair backrest middle gap
    [852, 166], // woman's chair backrest gap
    [855, 209], // woman's chair backrest gap
  ];
  for (const [sx, sy] of enclosedSeeds) {
    pushSeed(sx, sy);
  }
  for (let y = 30; y < 130; y++) {
    for (let x = 260; x < 390; x++) {
      pushSeed(x, y);
    }
  }

  while (qh < qt) {
    const idx = queue[qh++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0 && !visited[idx - 1] && canFlood(idx - 1)) {
      visited[idx - 1] = 1;
      isBg[idx - 1] = 1;
      queue[qt++] = idx - 1;
    }
    if (x < w - 1 && !visited[idx + 1] && canFlood(idx + 1)) {
      visited[idx + 1] = 1;
      isBg[idx + 1] = 1;
      queue[qt++] = idx + 1;
    }
    if (y > 0 && !visited[idx - w] && canFlood(idx - w)) {
      visited[idx - w] = 1;
      isBg[idx - w] = 1;
      queue[qt++] = idx - w;
    }
    if (y < h - 1 && !visited[idx + w] && canFlood(idx + w)) {
      visited[idx + w] = 1;
      isBg[idx + w] = 1;
      queue[qt++] = idx + w;
    }
  }

  const out = Buffer.from(data);
  for (let i = 0; i < w * h; i++) {
    if (isBg[i]) {
      const o = i * 4;
      out[o] = 0;
      out[o + 1] = 0;
      out[o + 2] = 0;
      out[o + 3] = 0;
    }
  }

  // Unmix white matte along the 2px boundary touching transparent background
  // so dark ink lines have zero pale halo on yellow or cream backgrounds.
  for (let pass = 0; pass < 2; pass++) {
    const toUpdate = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const o = i * 4;
        if (out[o + 3] === 0) continue;
        let touchesBg = false;
        for (let dy = -1; dy <= 1 && !touchesBg; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (out[((y + dy) * w + (x + dx)) * 4 + 3] === 0) {
              touchesBg = true;
              break;
            }
          }
        }
        if (!touchesBg) continue;
        const r = out[o];
        const g = out[o + 1];
        const b = out[o + 2];
        const min = Math.min(r, g, b);
        const max = Math.max(r, g, b);
        const lum = (r + g + b) / 3;
        if (max - min <= 24 && lum >= 90) {
          const alpha = Math.max(0, Math.min(1, (250 - lum) / (250 - 20)));
          const denom = Math.max(0.08, alpha);
          const nr = Math.round(Math.max(0, Math.min(255, (r - 250 * (1 - alpha)) / denom)));
          const ng = Math.round(Math.max(0, Math.min(255, (g - 250 * (1 - alpha)) / denom)));
          const nb = Math.round(Math.max(0, Math.min(255, (b - 250 * (1 - alpha)) / denom)));
          toUpdate.push([o, nr, ng, nb, Math.round(alpha * 255)]);
        }
      }
    }
    for (const [o, r, g, b, a] of toUpdate) {
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = a;
    }
  }

  const outInfo = await sharp(out, {
    raw: { width: w, height: h, channels: 4 },
  })
    .webp({ quality: 90, alphaQuality: 100, effort: 6 })
    .toFile(outPath);

  console.log(
    `Generated public/home/talking.webp (${outInfo.width}x${outInfo.height}, ${(outInfo.size / 1024).toFixed(1)} KB, transparent alpha)`
  );
}

async function run() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  for (const target of IMAGE_TARGETS) {
    const inputPath = path.join(SOURCE_DIR, target.file);
    const baseName = target.file.replace(/\.webp$/, "");
    const meta = await sharp(inputPath).metadata();

    for (const width of target.widths) {
      if (meta.width && width >= meta.width) continue;
      const outPath = path.join(OUTPUT_DIR, `${baseName}-${width}.webp`);
      const info = await sharp(inputPath)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: target.quality, effort: 6 })
        .toFile(outPath);

      const kb = (info.size / 1024).toFixed(1);
      console.log(
        `Generated public/home/${baseName}-${width}.webp (${info.width}x${info.height}, ${kb} KB)`
      );
    }
  }

  await generateHeardAssets();
  await generateTalkingAlpha();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
