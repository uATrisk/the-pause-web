/**
 * Makes what phones need: smaller pictures, the home screen icons and the page for when the internet is gone. Also
 * the soft copies that stand in place of the pictures at the top of the pages until those arrive.
 * Run it again after changing a source picture, the icon, or the words below: node scripts/make-phone-files.mjs
 */
import { readFile, stat, writeFile } from "node:fs/promises";
import sharp from "sharp";

const SMALLER = [
  ["public/home/heard-brush.webp", "public/home/heard-brush-phone.webp", 900, { quality: 88, alphaQuality: 80 }],
  ["public/home/talking.webp", "public/home/talking-720.webp", 720, { quality: 82, alphaQuality: 80 }],
  ["public/ink/untangling.webp", "public/ink/untangling-720.webp", 720, { quality: 80, alphaQuality: 80 }],
];
for (const [from, to, width, options] of SMALLER) {
  await sharp(from).resize({ width }).webp({ ...options, effort: 6 }).toFile(to);
  console.log(to, `${Math.round((await stat(to)).size / 1024)} KB`);
}

const TOPS = ["rest", "rest-phone", "walk", "walk-phone", "poppies", "poppies-phone", "mind", "lake", "sun"];
const previews = await Promise.all(TOPS.map(async (name) => {
  const { data, info } = await sharp(`public/home/${name}.webp`).resize({ width: 40 }).webp({ quality: 50, effort: 6 }).toBuffer({ resolveWithObject: true });
  return `  "${name}": { ratio: ${(info.width / info.height).toFixed(3)}, data: "${data.toString("base64")}" },\n`;
}));
await writeFile("components/site/previews.ts", `/** Made by scripts/make-phone-files.mjs. pictures.ts turns them into soft copies. */\nexport const PREVIEWS = {\n${previews.join("")}} as const;\n`);

// Phones and laptops keep an icon for a long time, so a changed one needs new names here and in app/manifest.ts.
const icon = await readFile("app/icon.svg", "utf8");
const ground = icon.match(/<rect [^>]*fill="(#[0-9A-Fa-f]{6})"/)?.[1];
// Android cuts this one to its own shape, so the colour fills it and the symbol keeps clear of the edge.
const symbol = icon.match(/<g transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)">([\s\S]*)<\/g>\s*<\/svg>/);
if (!symbol || !ground) throw new Error("app/icon.svg has another shape now. Change this script to match.");
const [, x, y, scale, paths] = symbol;
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${ground}"/><g transform="translate(256 256) scale(.8) translate(-256 -256) translate(${x} ${y}) scale(${scale})">${paths}</g></svg>`;
for (const [name, svg, size] of [["cobalt-192", icon, 192], ["cobalt-512", icon, 512], ["cobalt-maskable-512", maskable, 512]]) {
  await sharp(Buffer.from(svg), { density: 144 }).resize(size, size).png({ palette: true }).toFile(`public/brand/${name}.png`);
}
// An iPhone rounds the corners itself, so its icon has none.
await sharp(Buffer.from(icon.replace(/ rx="\d+"/, "")), { density: 144 }).resize(180, 180).png().toFile("app/apple-icon.png");
// One file with three sizes, for browsers that do not take the drawing itself.
const small = await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await sharp(Buffer.from(icon), { density: 144 }).resize(size, size).png().toBuffer() })));
const head = Buffer.alloc(6 + 16 * small.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(small.length, 4);
let place = head.length;
small.forEach(({ size, png }, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(size, at);
  head.writeUInt8(size, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(png.length, at + 8);
  head.writeUInt32LE(place, at + 12);
  place += png.length;
});
await writeFile("app/favicon.ico", Buffer.concat([head, ...small.map(({ png }) => png)]));

const data = async (file, type) => `data:${type};base64,${(await readFile(file)).toString("base64")}`;
const site = await readFile("content/site.ts", "utf8");
const phone = site.match(/tel:\+91(\d{5})(\d{5})/);
if (!phone) throw new Error("The clinic's phone number is not in content/site.ts.");
await writeFile("public/offline.html", `<!doctype html>
<!-- Made by scripts/make-phone-files.mjs. Everything is inside this one file, because nothing else can be loaded when it shows. -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="theme-color" content="#f7f3eb"><title>No internet right now · The Pause</title>
<style>
@font-face{font-family:Fraunces;src:url(${await data("public/home/Fraunces_400Regular.woff2", "font/woff2")})}
@font-face{font-family:Manrope;src:url(${await data("public/home/Manrope_400Regular.woff2", "font/woff2")})}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:32px 24px;background:#f7f3eb;color:#102949;font:1.05rem/1.55 Manrope,sans-serif;letter-spacing:-.012em;text-align:center}
.umbrella{width:150px;height:auto}
h1{margin:10px 0 0;font:400 clamp(2rem,9.2vw,2.25rem)/1.08 Fraunces,Georgia,serif;letter-spacing:-.05em}
p{margin:0;max-width:21em;color:#3c5064}
button{width:100%;max-width:23rem;min-height:48px;margin-top:10px;padding:0 24px;border:0;border-radius:99px;background:#102949;color:#fffefa;font:inherit;font-weight:700;cursor:pointer}
button:active{transform:scale(.98)}
a{color:#102949;font-weight:700;text-underline-offset:4px}
.help{margin-top:22px;font-size:.95rem}
:focus-visible{outline:3px solid #aa490a;outline-offset:3px}
</style></head><body>
<img class="umbrella" alt="" width="150" height="150" src="${await data("public/ink/umbrella.svg", "image/svg+xml")}">
<h1>No internet right now</h1>
<p>This page opens by itself when you’re back online.</p>
<button type="button">Try again</button>
<p class="help">Calls still work. The clinic: <a href="tel:+91${phone[1]}${phone[2]}">+91 ${phone[1]} ${phone[2]}</a>. In danger: <a href="tel:112">112</a>. Free support at any hour: <a href="tel:14416">14416</a>.</p>
<script>
document.querySelector("button").addEventListener("click", function () { location.reload(); });
addEventListener("online", function () { location.reload(); });
</script>
</body></html>
`);
