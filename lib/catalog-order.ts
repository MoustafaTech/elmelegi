type OrderableProduct = {
  id: string;
  category: string;
};

function displayRank(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function ensureDifferentOrder<T>(ordered: T[], original: T[]) {
  if (ordered.length < 2 || ordered.some((item, index) => item !== original[index])) return ordered;
  return [...ordered.slice(1), ordered[0]];
}

/**
 * Creates a stable Elmelegi display sequence without changing catalogue data.
 * Both category groups and the products inside every group are deliberately
 * ordered independently from the source catalogue.
 */
export function orderCatalogProducts<T extends OrderableProduct>(products: T[]) {
  const sourceCategories = [...new Set(products.map((product) => product.category))];
  const orderedCategories = ensureDifferentOrder(
    [...sourceCategories].sort((a, b) => (
      displayRank(`elmelegi-category-v1:${a}`) - displayRank(`elmelegi-category-v1:${b}`)
      || a.localeCompare(b)
    )),
    sourceCategories,
  );

  return orderedCategories.flatMap((category) => {
    const sourceProducts = products.filter((product) => product.category === category);
    return ensureDifferentOrder(
      [...sourceProducts].sort((a, b) => (
        displayRank(`elmelegi-product-v1:${category}:${a.id}`) - displayRank(`elmelegi-product-v1:${category}:${b.id}`)
        || a.id.localeCompare(b.id)
      )),
      sourceProducts,
    );
  });
}
