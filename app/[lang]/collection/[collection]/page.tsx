import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FlooringBrands } from "@/components/FlooringBrands";
import { CatalogExplorer } from "@/components/CatalogExplorer";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { categories, categoryBySlug, isLanguage, productsByCategory, publicCategories, publicProducts } from "@/lib/catalog";
import { copy, familyNames } from "@/lib/i18n";

export const dynamicParams = false;

export function generateStaticParams() {
  return ["ar", "en"].flatMap((lang) => categories.filter((category) => productsByCategory(category.slug).length > 0).map((category) => ({ lang, collection: category.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; collection: string }> }): Promise<Metadata> {
  const { lang, collection } = await params;
  const category = categoryBySlug(collection);
  if (!isLanguage(lang) || !category) return {};
  return {
    title: `${category[lang]} | ${lang === "ar" ? "المليجي للديكور" : "Elmelegi decorations"}`,
    description: lang === "ar" ? `تصفح ${category[lang]} في المليجي للديكور.` : `Browse ${category[lang]} at Elmelegi decorations.`,
    alternates: {
      canonical: `/${lang}/collection/${collection}`,
      languages: { ar: `/ar/collection/${collection}`, en: `/en/collection/${collection}` },
    },
  };
}

export default async function CollectionPage({ params }: { params: Promise<{ lang: string; collection: string }> }) {
  const { lang: language, collection } = await params;
  const category = categoryBySlug(collection);
  if (!isLanguage(language) || !category) notFound();
  const lang = language;
  const t = copy[lang];
  const collectionProducts = productsByCategory(collection);
  if (!collectionProducts.length) notFound();
  return (
    <div className="site" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <SiteHeader lang={lang} alternatePath={`/${lang === "ar" ? "en" : "ar"}/collection/${collection}`} />
      <main>
        <header className="page-intro page-intro-simple"><div className="shell"><div><div className="breadcrumbs"><Link href={`/${lang}`}>{t.breadcrumbHome}</Link><span>›</span><Link href={`/${lang}/category/${category.family}`}>{familyNames[lang][category.family]}</Link></div><h1>{category[lang]}</h1></div></div></header>
        {category.family === "flooring" ? <FlooringBrands lang={lang} collection={collection} /> : <section className="catalog-section"><div className="shell">
          <CatalogExplorer lang={lang} products={publicProducts} categories={publicCategories} initialFilters={[category.slug]} />
        </div></section>}
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
