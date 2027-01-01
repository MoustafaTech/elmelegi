import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogExplorer } from "@/components/CatalogExplorer";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isLanguage, publicCategories, publicProducts } from "@/lib/catalog";
import { copy } from "@/lib/i18n";

export const dynamicParams = false;

export function generateStaticParams() { return [{ lang: "ar" }, { lang: "en" }]; }

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const alternates = { canonical: `/${lang}/products`, languages: { ar: "/ar/products", en: "/en/products" } };
  return lang === "en"
    ? { title: "All products | Elmelegi decorations", description: "Browse doors, flooring and wall panels at Elmelegi decorations.", alternates }
    : { title: "كل المنتجات | المليجي للديكور", description: "تصفح الأبواب والأرضيات وتجاليد الحوائط في المليجي للديكور.", alternates };
}

export default async function ProductsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: value } = await params;
  if (!isLanguage(value)) notFound();
  const lang = value;
  const t = copy[lang];
  return (
    <div className="site" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <SiteHeader lang={lang} alternatePath={`/${lang === "ar" ? "en" : "ar"}/products`} />
      <main>
        <header className="page-intro page-intro-simple"><div className="shell"><h1>{t.catalogTitle}</h1></div></header>
        <section className="catalog-section"><div className="shell">
          <CatalogExplorer lang={lang} products={publicProducts} categories={publicCategories} />
        </div></section>
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
