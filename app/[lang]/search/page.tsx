import type { Metadata } from "next";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isLanguage, products } from "@/lib/catalog";
import { copy } from "@/lib/i18n";
import { searchProducts } from "@/lib/search";

export function generateStaticParams() { return [{ lang: "ar" }, { lang: "en" }]; }

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  // Results depend on a ?q= query, so every variant canonicalises to the bare search page.
  const alternates = { canonical: `/${lang}/search`, languages: { ar: "/ar/search", en: "/en/search" } };
  return lang === "en"
    ? { title: "Product search | Elmelegi decorations", description: "Search Elmelegi decorations door, flooring and wall-panel models by name, category or model code.", alternates }
    : { title: "البحث في المنتجات | المليجي للديكور", description: "ابحث في موديلات الأبواب والأرضيات وتجاليد الحوائط بالاسم أو الكود.", alternates };
}

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { lang: value } = await params;
  if (!isLanguage(value)) notFound();
  const lang = value;
  const queryValue = (await searchParams).q;
  const query = (Array.isArray(queryValue) ? queryValue[0] : queryValue || "").slice(0, 100);
  const results = searchProducts(products, query, lang);
  const t = copy[lang];
  const quickSearches = lang === "ar" ? ["أبواب مصفحة", "أبواب داخلية", "باركيه", "تجاليد"] : ["Armored doors", "Interior doors", "Flooring", "Wall panels"];

  return (
    <div className="site" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <SiteHeader lang={lang} />
      <main>
        <header className="search-page-intro">
          <div className="shell">
            <h1>{t.searchTitle}</h1>
            <form className="search-page-form" action={`/${lang}/search`} method="get" role="search">
              <Search size={24} aria-hidden="true" />
              <input name="q" type="text" inputMode="search" role="searchbox" defaultValue={query} placeholder={t.searchPlaceholder} aria-label={t.searchPlaceholder} />
              {query && <Link href={`/${lang}/search`} aria-label={t.searchClear}><X size={19} /></Link>}
              <button type="submit">{t.search}</button>
            </form>
            <div className="search-page-quick">
              <span>{t.searchQuickLinks}</span>
              {quickSearches.map((item) => <Link key={item} href={`/${lang}/search?q=${encodeURIComponent(item)}`}>{item}</Link>)}
            </div>
          </div>
        </header>

        <section className="search-page-results">
          <div className="shell">
            {query ? (
              <>
                <div className="search-page-results-head">
                  <div><p>{t.searchResults}</p><h2>“{query}”</h2></div>
                </div>
                {results.length > 0 ? (
                  <div className="product-grid">{results.map(({ product }, index) => <ProductCard key={product.id} product={product} lang={lang} priority={index < 4} />)}</div>
                ) : (
                  <div className="search-page-empty"><Search size={34} /><h2>{t.searchNoResults}</h2><p>{t.searchNoResultsBody}</p></div>
                )}
              </>
            ) : (
              <div className="search-page-empty"><Search size={34} /><h2>{t.searchHint}</h2><p>{t.catalogBody}</p></div>
            )}
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
