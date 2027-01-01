import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, MessageCircle, Phone } from "lucide-react";
import { notFound } from "next/navigation";
import { FlooringSpecifications } from "@/components/FlooringSpecifications";
import { AgtSpecifications } from "@/components/AgtSpecifications";
import { agtCollection } from "@/lib/agt-flooring";
import { ProductCard } from "@/components/ProductCard";
import { ProductImageBrand } from "@/components/ProductImageBrand";
import { ResilientImage as Image } from "@/components/ResilientImage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isLanguage, productBySlug, products, productsByCategory, productsByFamily, imageAspectRatio } from "@/lib/catalog";
import { imageBlurDataUrl } from "@/lib/images";
import { copy, familyNames, flooringOriginLabel, whatsappUrl } from "@/lib/i18n";
import { JsonLd, productJsonLd } from "@/lib/structured-data";

export const dynamicParams = false;

export function generateStaticParams() { return ["ar", "en"].flatMap((lang) => products.map((product) => ({ lang, slug: product.slug }))); }

export async function generateMetadata({ params }: { params: Promise<{ lang: string; slug: string }> }): Promise<Metadata> {
  const { lang, slug } = await params;
  const product = productBySlug(slug);
  if (!isLanguage(lang) || !product) return {};
  const title = `${familyNames[lang][product.family]} ${product.name[lang]}`;
  return {
    title: `${title} | ${lang === "ar" ? "المليجي للديكور" : "Elmelegi decorations"}`,
    // Arabic uses U+060C; the Latin comma would look wrong in Arabic and vice versa.
    description: `${product.categoryName[lang]}${lang === "ar" ? "،" : ","} ${copy[lang].model}: ${product.code}. ${copy[lang].noPrice}.`,
    alternates: {
      canonical: `/${lang}/product/${slug}`,
      languages: { ar: `/ar/product/${slug}`, en: `/en/product/${slug}` },
    },
    openGraph: { title, description: `${product.categoryName[lang]} · ${product.code}`, url: `/${lang}/product/${slug}`, images: [{ url: product.image, width: product.imageWidth ?? 1200, height: product.imageHeight ?? 1500, alt: title }] },
    twitter: { card: "summary_large_image", title, images: [product.image] },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang: language, slug } = await params;
  const product = productBySlug(slug);
  if (!isLanguage(language) || !product) notFound();
  const lang = language;
  const t = copy[lang];
  const relatedPool = productsByCategory(product.category).filter((item) => item.id !== product.id);
  const related = [...relatedPool, ...productsByFamily(product.family).filter((item) => item.id !== product.id && !relatedPool.some((relatedItem) => relatedItem.id === item.id))].slice(0, 4);
  const agt = product.agt ? agtCollection(product.agt.collection) : undefined;
  const isFlooring = product.family === "flooring";
  const flooringOrigin = isFlooring ? flooringOriginLabel(product.agt ? "tr" : product.flooring?.country, lang) : undefined;
  const inquiry = lang === "ar" ? `مرحباً، أريد الاستفسار عن موديل ${product.code} من ${product.categoryName.ar}` : `Hello, I would like to ask about model ${product.code} from ${product.categoryName.en}`;
  return (
    <div className={isFlooring ? "site agt-product-page" : "site"} lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <JsonLd data={productJsonLd(product, lang)} />
      <SiteHeader lang={lang} />
      <main className="product-page"><div className="shell">
        <div className="breadcrumbs" style={{ color: "var(--muted)" }}><Link href={`/${lang}`}>{t.breadcrumbHome}</Link><span>›</span><Link href={`/${lang}/category/${product.family}`}>{familyNames[lang][product.family]}</Link><span>›</span><Link href={`/${lang}/collection/${product.category}`}>{product.categoryName[lang]}</Link></div>
        <div className="product-layout">
          <div className="product-image-wrap">
            <div className="product-image-large" style={{ "--ratio": imageAspectRatio(product) } as React.CSSProperties}><Image src={product.image} alt={`${familyNames[lang][product.family]} ${product.name[lang]}`} fill priority sizes="(max-width: 840px) 100vw, 56vw" placeholder="blur" blurDataURL={imageBlurDataUrl} /><ProductImageBrand category={product.category} /></div>
            {product.additionalImages?.map((view) => (
              <figure className="product-additional-view" key={view.image}>
                <figcaption>{view.label[lang]}</figcaption>
                <div className="product-image-large" style={{ "--ratio": isFlooring ? "auto" : imageAspectRatio(product) } as React.CSSProperties}>
                  <Image src={view.image} alt={`${product.code}: ${view.label[lang]}`} fill sizes="(max-width: 840px) 100vw, 56vw" />
                  <ProductImageBrand category={product.category} />
                </div>
              </figure>
            ))}
          </div>
          <div className="product-details">
            <p className="product-family">{product.categoryName[lang]}</p>
            <h1 dir={isFlooring && lang === "ar" ? "rtl" : "ltr"}>{product.name[lang]}</h1>
            <div className="product-meta"><div><span>{t.model}</span><b dir="ltr">{product.code}</b></div><div><span>{t.collection}</span><Link href={`/${lang}/collection/${product.category}`}>{product.categoryName[lang]}</Link></div></div>
            {flooringOrigin && <p className="agt-origin">{flooringOrigin}</p>}
            <p className="product-description">{product.description[lang]}</p>
            {agt && <AgtSpecifications collection={agt} lang={lang} premium={product.agt?.premium} />}
            {product.flooring && <FlooringSpecifications product={product} lang={lang} />}
            <p className="availability"><CheckCircle2 size={17} /> {t.noPrice}</p>
            <div className="product-actions"><a className="button button-primary" href={whatsappUrl(inquiry)} target="_blank" rel="noreferrer"><MessageCircle size={19} /> {t.whatsapp}</a><a className="button button-ghost" href="tel:+201043469147"><Phone size={18} /> {t.call}</a></div>
          </div>
        </div>

        <section className="related-section"><div className="section-heading"><p className="eyebrow dark">{product.categoryName[lang]}</p><h2>{t.related}</h2></div><div className="product-grid">{related.map((item) => <ProductCard key={item.id} product={item} lang={lang} />)}</div></section>
      </div></main>
      <SiteFooter lang={lang} />
    </div>
  );
}
