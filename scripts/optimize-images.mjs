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

async function generateHeardMask() {
  const inputPath = path.join(SOURCE_DIR, "heard.webp");
  const outPath = path.join(OUTPUT_DIR, "heard-mask.webp");

  const { data, info } = await sharp(inputPath)
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Invert dark-ink-on-white into white-ink-on-pure-black so Safari does not
  // need CSS filter: invert(1) inside an SVG luminance mask.
  // Clamp faint compression residue near white (original >= 248 -> 0) and
  // deep ink (original <= 16 -> 255) for spotless edges with no rectangle tint.
  const inverted = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < inverted.length; i++) {
    const src = data[i];
    if (src >= 248) {
      inverted[i] = 0;
    } else if (src <= 16) {
      inverted[i] = 255;
    } else {
      inverted[i] = Math.round(((248 - src) / (248 - 16)) * 255);
    }
  }

  const outInfo = await sharp(inverted, {
    raw: { width: info.width, height: info.height, channels: 1 },
  })
    .webp({ quality: 92, effort: 6, nearLossless: false })
    .toFile(outPath);

  const kb = (outInfo.size / 1024).toFixed(1);
  console.log(
    `Generated public/home/heard-mask.webp (${outInfo.width}x${outInfo.height}, ${kb} KB)`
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

  await generateHeardMask();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
