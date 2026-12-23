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

  // Also bake the exact theme brush ink (#164baa) with pure inverted grayscale
  // as alpha (1:1 dry-brush marks, rough edges, and faded underline tail).
  // RGB = (22, 75, 170). Lossless keeps every single dry-brush tone intact.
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
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
