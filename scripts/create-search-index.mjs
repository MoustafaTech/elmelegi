import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const catalog = JSON.parse(await readFile(path.join(root, "data/catalog.json"), "utf8"));
const searchIndex = catalog.products.map((product) => ({
  id: product.id,
  slug: product.slug,
  family: product.family,
  categoryName: product.categoryName,
  name: product.name,
  code: product.code,
  image: product.image,
}));

await writeFile(path.join(root, "data/search-index.json"), `${JSON.stringify(searchIndex)}\n`);
console.log(JSON.stringify({ products: searchIndex.length, fieldsPerProduct: Object.keys(searchIndex[0]).length }, null, 2));
