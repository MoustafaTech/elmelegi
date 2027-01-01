import type { CatalogProduct, Language } from '@/lib/catalog';

export function FlooringSpecifications({ product, lang }: { product: CatalogProduct; lang: Language }) {
  const specs = product.flooring?.features ?? [];
  return <dl className="agt-essential-features">{specs.map(feature => <div key={feature.label.en}><dt>{feature.label[lang]}</dt><dd>{feature.value[lang]}</dd></div>)}</dl>;
}
