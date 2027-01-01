import { AgtFlooring } from '@/components/AgtFlooring';
import { FlooringSection } from '@/components/FlooringSection';
import { ProductCard } from '@/components/ProductCard';
import { productsByCategory, type Language } from '@/lib/catalog';

export const flooringBrands: { slug: string; name: string; country?: 'tr' | 'de' }[] = [
  { slug: 'agt', name: 'AGT', country: 'tr' },
  { slug: 'camsan', name: 'Çamsan', country: 'tr' },
  { slug: 'terra', name: 'Terra Click', country: 'tr' },
  { slug: 'vario', name: 'Vario Clic', country: 'tr' },
  { slug: 'krono', name: 'Krono Original', country: 'tr' },
  { slug: 'classen', name: 'Classen', country: 'de' },
  { slug: 'spc-flooring', name: 'SPC Flooring' },
];

export function FlooringBrands({ lang, collection }: { lang: Language; collection?: string }) {
  const basePath = collection ? `/${lang}/collection/${collection}` : `/${lang}/category/flooring`;
  return <>{flooringBrands.filter(brand => !collection || brand.slug === collection).map(brand => {
    if (brand.slug === 'agt') return <AgtFlooring lang={lang} basePath={basePath} key={brand.slug} />;
    const products = productsByCategory(brand.slug);
    return <FlooringSection lang={lang} brand={brand.slug} name={brand.name} country={brand.country} count={products.length} basePath={basePath} key={brand.slug}>
      {products.map(product => <ProductCard product={product} lang={lang} key={product.id} />)}
    </FlooringSection>;
  })}</>;
}
