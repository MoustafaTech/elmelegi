import type { MetadataRoute } from "next";
import { categories, families, products, productsByCategory } from "@/lib/catalog";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl;
  const paths = [
    ...["ar", "en"].flatMap((lang) => [
      `/${lang}`,
      `/${lang}/products`,
      ...families.map((family) => `/${lang}/category/${family}`),
      ...categories.filter((category) => productsByCategory(category.slug).length > 0).map((category) => `/${lang}/collection/${category.slug}`),
      ...products.map((product) => `/${lang}/product/${product.slug}`),
    ]),
  ];
  return paths.map((path) => ({ url: `${base}${path}`, changeFrequency: path.includes("/product/") ? "monthly" : "weekly", priority: path === "/ar" || path === "/en" ? 1 : path.includes("/product/") ? 0.7 : 0.8 }));
}
