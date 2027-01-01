import catalogData from "@/data/catalog.json";
import { orderCatalogProducts } from "@/lib/catalog-order";

export type Language = "ar" | "en";
export type Family = "armored" | "interior" | "handles" | "flooring" | "panels";

export type CatalogProduct = {
  id: string;
  slug: string;
  family: Family;
  category: string;
  categoryName: Record<Language, string>;
  name: Record<Language, string>;
  code: string;
  description: Record<Language, string>;
  image: string;
  originalImage: string;
  sourceUrl: string;
  sourceImageUrl: string;
  sourceSha256: string;
  /** Pixel size of the shipped render. Absent on older products, which are all 1200x1500. */
  imageWidth?: number;
  imageHeight?: number;
  flooring?: { country?: "tr" | "de"; page: number; series?: string; features: { label: Record<Language, string>; value: Record<Language, string> }[] };
  agt?: { collection: string; page: number; premium: boolean };
  additionalImages?: { image: string; label: Record<Language, string> }[];
};

export type CatalogCategory = {
  family: Family;
  slug: string;
  source: string;
  en: string;
  ar: string;
};

export type CatalogDisplayProduct = Pick<CatalogProduct, "id" | "slug" | "family" | "category" | "categoryName" | "name" | "code" | "image" | "imageWidth" | "imageHeight">;
export type CatalogDisplayCategory = Pick<CatalogCategory, "family" | "slug" | "en" | "ar">;

export const products = catalogData.products as CatalogProduct[];
export const categories = catalogData.categories as CatalogCategory[];
const displayOrderedProducts = orderCatalogProducts(products);
export const publicProducts: CatalogDisplayProduct[] = displayOrderedProducts.map(({ id, slug, family, category, categoryName, name, code, image, imageWidth, imageHeight }) => ({ id, slug, family, category, categoryName, name, code, image, imageWidth, imageHeight }));
export const publicCategories: CatalogDisplayCategory[] = categories
  .filter((catalogCategory) => products.some((product) => product.category === catalogCategory.slug))
  .map(({ family, slug, en, ar }) => ({ family, slug, en, ar }));
export const families: Family[] = ["armored", "interior", "handles", "flooring", "panels"];

export function isLanguage(value: string): value is Language {
  return value === "ar" || value === "en";
}

export function isFamily(value: string): value is Family {
  return families.includes(value as Family);
}

export function productBySlug(slug: string) {
  return products.find((product) => product.slug === slug);
}

export function productsByFamily(family: Family) {
  return displayOrderedProducts.filter((product) => product.family === family);
}

export function productsByCategory(category: string) {
  return displayOrderedProducts.filter((product) => product.category === category);
}

export function categoryBySlug(slug: string) {
  return categories.find((category) => category.slug === slug);
}

/**
 * The render's proportions as a CSS aspect-ratio value. Every product ships on
 * the same 1200x1500 canvas — sources of other shapes are fitted inside it with
 * an edge-extended fill at import — so this is 4/5 for the whole catalogue and
 * cards and product pages come out the same size everywhere. It still reads the
 * recorded size rather than assuming, so a render that ever broke the rule would
 * show whole rather than cropped.
 */
export function imageAspectRatio(product: Pick<CatalogProduct, "imageWidth" | "imageHeight">) {
  return product.imageWidth && product.imageHeight ? `${product.imageWidth} / ${product.imageHeight}` : "4 / 5";
}
