import { ProductCard } from '@/components/ProductCard';
import { FlooringSection } from '@/components/FlooringSection';
import { productsByCategory, type Language } from '@/lib/catalog';

export function AgtFlooring({ lang, basePath = `/${lang}/category/flooring` }: { lang: Language; basePath?: string }) {
  const products = productsByCategory('agt');
  return <FlooringSection lang={lang} brand="agt" name="AGT" country="tr" count={products.length} basePath={basePath}>
    {products.map((product, index) => <ProductCard product={product} lang={lang} key={product.id} priority={index < 3} />)}
  </FlooringSection>;
}
