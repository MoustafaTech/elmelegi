import type { CatalogDisplayCategory, Family } from "@/lib/catalog";

export function normalizeCatalogFilters(filters: string[], categories: CatalogDisplayCategory[], includeFamilies = true) {
  const validFilters = new Set<string>([
    ...(includeFamilies ? ["armored", "interior", "handles", "flooring", "panels"] : []),
    ...categories.map((category) => category.slug),
  ]);

  return [...new Set(filters.filter((filter) => validFilters.has(filter)))];
}

export function filterCatalogProducts<T extends { family: Family; category: string }>(products: T[], filters: string[]) {
  if (filters.length === 0) return products;
  const selected = new Set(filters);

  return products.filter((product) => selected.has(product.family) || selected.has(product.category));
}

export type CatalogGroup<T> = { key: string; products: T[] };

/**
 * Split the visible products into one bucket per active filter.
 *
 * With a single filter every product belongs to it, so grouping would only add
 * a redundant heading — the caller falls back to a plain grid in that case.
 *
 * A product can satisfy two active filters at once (choosing the "armored"
 * type and the "turkish-armored-doors" collection both match a Turkish door).
 * It is placed in the most specific bucket it qualifies for, so it appears
 * exactly once and the per-group counts still add up to the total.
 */
export function groupCatalogProducts<T extends { family: Family; category: string }>(
  products: T[],
  filters: string[],
): CatalogGroup<T>[] {
  if (filters.length < 2) return [];
  const selected = new Set(filters);
  const buckets = new Map<string, T[]>(filters.map((filter) => [filter, []]));

  for (const product of products) {
    const key = selected.has(product.category)
      ? product.category
      : selected.has(product.family)
        ? product.family
        : null;
    if (key) buckets.get(key)?.push(product);
  }

  // Keep the order the filters were chosen in, and drop any that matched nothing.
  return filters
    .map((key) => ({ key, products: buckets.get(key) ?? [] }))
    .filter((group) => group.products.length > 0);
}

/** Read repeated `?filter=` values out of a route's searchParams. */
export function filtersFromSearchParams(searchParams: Record<string, string | string[] | undefined>) {
  const raw = searchParams.filter;
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}

/** The inverse: turn a filter list back into `?filter=a&filter=b` (empty when there are none). */
export function filterQueryString(filters: string[]) {
  const params = new URLSearchParams();
  filters.forEach((filter) => params.append("filter", filter));
  return params.size > 0 ? `?${params.toString()}` : "";
}
