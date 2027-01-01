import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FlooringBrands } from "@/components/FlooringBrands";
import { CatalogExplorer } from "@/components/CatalogExplorer";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { families, isFamily, isLanguage, publicCategories, publicProducts } from "@/lib/catalog";
import { copy, familyNames } from "@/lib/i18n";

export const dynamicParams = false;

export function generateStaticParams() { return ["ar", "en"].flatMap((lang) => families.map((family) => ({ lang, family }))); }

export async function generateMetadata({ params }: { params: Promise<{ lang: string; family: string }> }): Promise<Metadata> {
  const { lang, family } = await params;
  if (!isLanguage(lang) || !isFamily(family)) return {};
  const title = familyNames[lang][family];
  return {
    title: `${title} | ${lang === "ar" ? "المليجي للديكور" : "Elmelegi decorations"}`,
    description: family === "flooring" ? (lang === "ar" ? "أرضيات لامينيت وSPC مع صور التشطيبات والمميزات الأساسية." : "Explore laminate and SPC flooring with room photos, finish samples and essential product features.") : lang === "ar" ? `تصفح ${title} في المليجي للديكور.` : `Browse ${title} at Elmelegi decorations.`,
    alternates: {
      canonical: `/${lang}/category/${family}`,
      languages: { ar: `/ar/category/${family}`, en: `/en/category/${family}` },
    },
  };
}

export default async function FamilyPage({ params }: { params: Promise<{ lang: string; family: string }> }) {
  const { lang: language, family: familyValue } = await params;
  if (!isLanguage(language) || !isFamily(familyValue)) notFound();
  const lang = language;
  const family = familyValue;
  const t = copy[lang];
  const sectionProducts = publicProducts.filter((product) => product.family === family);
  const sectionCategories = publicCategories.filter((category) => category.family === family);
  return (
    <div className="site" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <SiteHeader lang={lang} alternatePath={`/${lang === "ar" ? "en" : "ar"}/category/${family}`} />
      <main>
        <header className={family === "flooring" ? "page-intro page-intro-simple flooring-page-intro" : "page-intro page-intro-simple"}><div className="shell"><div><div className="breadcrumbs"><Link href={`/${lang}`}>{t.breadcrumbHome}</Link><span>›</span><Link href={`/${lang}/products`}>{t.nav.products}</Link></div><h1>{family === "flooring" ? (lang === "ar" ? "الأرضيات" : "Flooring") : familyNames[lang][family]}</h1></div></div></header>
        {family === "flooring" ? <FlooringBrands lang={lang} /> : <section className="catalog-section"><div className="shell">
          <CatalogExplorer
            lang={lang}
            products={sectionProducts}
            categories={sectionCategories}
            basePath={`/${lang}/category/${family}`}
            showProductTypes={false}
            groupByCollection={family === "interior"}
          />
        </div></section>}
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
