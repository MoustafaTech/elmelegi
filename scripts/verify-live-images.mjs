import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const baseUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));
const failures = [];
let totalBytes = 0;

async function verifyImage(product) {
  const url = `${baseUrl}${product.image.startsWith("/") ? "" : "/"}${product.image}`;
  try {
    const response = await fetch(url, { redirect: "follow" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("image/webp")) throw new Error(`unexpected content type ${contentType || "missing"}`);
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length < 1_000) throw new Error(`suspiciously small response: ${body.length} bytes`);
    totalBytes += body.length;
  } catch (error) {
    failures.push({ id: product.id, image: product.image, error: error.message });
  }
}

for (let index = 0; index < catalog.products.length; index += 12) {
  await Promise.all(catalog.products.slice(index, index + 12).map(verifyImage));
}

const report = {
  verifiedAt: new Date().toISOString(),
  baseUrl,
  imagesChecked: catalog.products.length,
  wallPanelImagesChecked: catalog.products.filter((product) => product.family === "panels").length,
  totalBytes,
  failures,
};

await mkdir(path.join(root, "test-results"), { recursive: true });
await writeFile(path.join(root, "test-results/production-image-http-verification.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
