// Vẽ ảnh món demo: SVG (scripts/demo/dishes.ts) → WebP 1200×900 trong scripts/demo/images.
// Chạy: npm run demo:images [slug…] [--sheet <tệp.png>]   (--sheet: ghép ảnh nhỏ thành 1 tờ để xem nhanh)
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import sharpModule from "sharp";
import { IMAGES_DIR } from "./build";
import { DISH_SLUGS, renderDish } from "./dishes";

// vinext khai báo module "sharp" là `unknown` (next-external-stubs.d.ts) ⇒ tự khai báo phần dùng tới.
type Img = {
  png(): Img;
  webp(o: { quality: number; effort?: number }): Img;
  resize(w: number, h: number): Img;
  composite(list: { input: Buffer; left: number; top: number }[]): Img;
  toBuffer(): Promise<Buffer>;
  toFile(file: string): Promise<unknown>;
};
type Input = Buffer | { create: { width: number; height: number; channels: 3 | 4; background: string } };
const sharp = sharpModule as (input: Input, o?: { unlimited?: boolean }) => Img;

const args = process.argv.slice(2);
const sheetAt = args.indexOf("--sheet");
const sheet = sheetAt >= 0 ? args[sheetAt + 1] : null;
const svgDir = args.includes("--svg") ? ".wrangler/demo-svg" : null;
const picked = args.filter((a, i) => !a.startsWith("--") && (sheetAt < 0 || i !== sheetAt + 1));
const list = picked.length ? picked : DISH_SLUGS;

mkdirSync(IMAGES_DIR, { recursive: true });
if (svgDir) mkdirSync(svgDir, { recursive: true });
const thumbs: { slug: string; buf: Buffer }[] = [];
for (const slug of list) {
  const t0 = Date.now();
  const svg = renderDish(slug);
  if (svgDir) writeFileSync(`${svgDir}/${slug}.svg`, svg);
  const file = `${IMAGES_DIR}/${slug}.webp`;
  const png = await sharp(Buffer.from(svg), { unlimited: true }).png().toBuffer();
  await sharp(png).webp({ quality: 84, effort: 5 }).toFile(file);
  if (sheet) thumbs.push({ slug, buf: await sharp(png).resize(400, 300).png().toBuffer() });
  process.stdout.write(`${slug.padEnd(22)} ${(statSync(file).size / 1024).toFixed(0).padStart(4)} KB  svg ${(svg.length / 1024).toFixed(0)} KB  ${Date.now() - t0} ms\n`);
}

if (sheet) {
  const cols = Math.min(6, thumbs.length);
  const rows = Math.ceil(thumbs.length / cols);
  const label = (s: string) =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="30"><rect width="400" height="30" fill="#000" opacity="0.6"/><text x="8" y="21" font-family="Arial" font-size="18" fill="#fff">${s}</text></svg>`);
  await sharp({ create: { width: cols * 400, height: rows * 300, channels: 3, background: "#222" } })
    .composite(
      thumbs.flatMap((t, i) => [
        { input: t.buf, left: (i % cols) * 400, top: Math.floor(i / cols) * 300 },
        { input: label(t.slug), left: (i % cols) * 400, top: Math.floor(i / cols) * 300 + 270 },
      ]),
    )
    .png()
    .toFile(sheet);
  process.stdout.write(`Tờ xem nhanh: ${sheet}\n`);
}
