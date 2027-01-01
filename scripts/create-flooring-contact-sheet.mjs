import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));
const flooring = catalog.products.filter((product) => product.family === "flooring");
const useComposites = process.env.MODE === "composite";
const cellWidth = 210;
const cellHeight = 290;
const columns = 5;
const composites = [];

for (let index = 0; index < flooring.length; index += 1) {
  const product = flooring[index];
  const imagePath = useComposites
    ? path.join(root, "public", product.image)
    : path.join(root, product.originalImage);
  const image = await sharp(imagePath)
    .resize({ width: 190, height: 240, fit: "contain", background: "#eee9df" })
    .png()
    .toBuffer();
  const label = Buffer.from(
    `<svg width="${cellWidth}" height="40"><rect width="100%" height="100%" fill="#171513"/><text x="10" y="25" fill="#e6b36c" font-family="Arial" font-size="13">${product.id} · ${product.code} · ${product.category.replace("-flooring", "")}</text></svg>`,
  );
  const left = (index % columns) * cellWidth;
  const top = Math.floor(index / columns) * cellHeight;
  composites.push({ input: image, left: left + 10, top: top + 40 });
  composites.push({ input: label, left, top });
}

await mkdir(path.join(root, "test-results"), { recursive: true });
await sharp({
  create: {
    width: cellWidth * columns,
    height: cellHeight * Math.ceil(flooring.length / columns),
    channels: 3,
    background: "#f5f2eb",
  },
})
  .composite(composites)
  .png()
  .toFile(
    path.join(
      root,
      "test-results",
      useComposites ? "flooring-composite-contact-sheet.png" : "flooring-source-contact-sheet.png",
    ),
  );
