/** A shared, crisp brand signature without altering the photographed finish. */
export function ProductImageBrand({ category }: { category: string }) {
  if (!["classen", "camsan", "krono", "turkish-egyptian-interior-doors"].includes(category)) return null;
  return <span className="product-image-brand" aria-hidden="true" dir="ltr"><span className="product-image-brand-mark" />Elmelegi decorations</span>;
}
