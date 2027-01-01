import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { ResilientImage as Image } from "@/components/ResilientImage";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { families, isLanguage, products, productsByFamily, type Family } from "@/lib/catalog";
import { imageBlurDataUrl } from "@/lib/images";
import { copy, familyNames, whatsappUrl } from "@/lib/i18n";
import { mapsDirectionsUrl, mapsEmbedUrl } from "@/lib/location";
import { FacebookIcon, InstagramIcon } from "@/components/SocialIcons";
import { socialLinks } from "@/lib/social";
import { JsonLd, brandJsonLd } from "@/lib/structured-data";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ lang: "ar" }, { lang: "en" }];
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLanguage(lang)) return {};
  const isArabic = lang === "ar";
  const title = isArabic
    ? "المليجي للديكور | أبواب وأرضيات وتجاليد حوائط"
    : "Elmelegi decorations | Doors, wood flooring and wall panels";
  const description = isArabic
    ? "المليجي للديكور: أبواب مصفحة وأبواب داخلية وباركيه وأرضيات خشبية وتجاليد حوائط."
    : "Elmelegi decorations armored doors, interior doors, parquet, wood flooring and wall panels.";
  return {
    title,
    description,
    alternates: { canonical: `/${lang}`, languages: { ar: "/ar", en: "/en" } },
    openGraph: {
      title,
      description,
      url: `/${lang}`,
      images: [{ url: "/brand/elmelegi-share-v2.jpg", width: 1200, height: 630, alt: isArabic ? "المليجي للديكور - أبواب وأرضيات وتجاليد حوائط" : "Elmelegi decorations doors, flooring and wall panels" }],
      locale: isArabic ? "ar_EG" : "en_EG",
      type: "website",
    },
    twitter: { card: "summary_large_image", title, description, images: ["/brand/elmelegi-share-v2.jpg"] },
  };
}

// The product whose render fronts each category card on the home page. If one is
// ever retired from the catalogue the card falls back to the first product in
// that family rather than failing the build.
const familyImageIds: Record<Family, string> = { armored: "td05533f", interior: "21", handles: "handle-701-bronze", flooring: "agt-marco-polo-919", panels: "wp-137" };

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: value } = await params;
  if (!isLanguage(value)) notFound();
  const lang = value;
  const t = copy[lang];
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const featured = [
    ...productsByFamily("armored").slice(0, 2),
    ...productsByFamily("interior").slice(0, 2),
    ...productsByFamily("flooring").slice(0, 4),
    ...productsByFamily("panels").slice(0, 4),
  ];
  return (
    <div className="site" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <JsonLd data={brandJsonLd(lang)} />
      <SiteHeader lang={lang} />
      <main>
        <section className="home-hero">
          <div className="shell hero-layout">
            <div className="hero-copy">
              <h1>{t.heroTitle}</h1>
              <p className="hero-lead">{t.heroBody}</p>
              <div className="action-row">
                <Link className="button button-primary" href={`/${lang}/products`}>{t.heroCta} <Arrow size={19} /></Link>
                <a className="button button-ghost" href={whatsappUrl(lang === "ar" ? "مرحباً، أريد المساعدة في اختيار منتج من المليجي للديكور" : "Hello, I would like help choosing an Elmelegi decorations product")} target="_blank" rel="noreferrer"><MessageCircle size={19} /> {t.whatsapp}</a>
              </div>
            </div>
            <div className="hero-showcase">
              <Image
                className="hero-image"
                src="/brand/elmelegi-collection-hero.webp"
                alt={lang === "ar" ? "أبواب مصفحة وأبواب داخلية وأرضيات خشبية في مساحة متكاملة" : "Armored door, interior door and wood flooring shown in one complete interior"}
                width={1536}
                height={1024}
                priority
                sizes="(max-width: 840px) calc(100vw - 40px), 58vw"
                placeholder="blur"
                blurDataURL={imageBlurDataUrl}
              />
            </div>
          </div>
        </section>

        <section className="section families-section">
          <div className="shell">
            <div className="section-heading">
              <h2>{t.familiesTitle}</h2>
            </div>
            <div className="family-grid">
              {families.map((family) => {
                const product = products.find((item) => item.id === familyImageIds[family]) ?? productsByFamily(family)[0];
                return (
                  <Link className="family-card" key={family} href={`/${lang}/category/${family}`}>
                    <div className="family-image"><Image src={product.image} alt="" fill sizes="(max-width: 760px) 100vw, 33vw" placeholder="blur" blurDataURL={imageBlurDataUrl} /></div>
                    <div className="family-copy">
                      <h3>{familyNames[lang][family]}</h3>
                      <p>{t.explore} <Arrow size={17} /></p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <section className="section featured-section">
          <div className="shell">
            <div className="section-heading split-heading">
              <div><h2>{t.featuredTitle}</h2></div>
              <Link className="text-link" href={`/${lang}/products`}>{t.allProducts} <Arrow size={18} /></Link>
            </div>
            <div className="product-grid">
              {featured.map((product, index) => <ProductCard key={product.id} product={product} lang={lang} priority={index < 4} />)}
            </div>
          </div>
        </section>

        <section className="connect-section" id="connect">
          <div className="shell">
            <div className="connect-grid">
              <div className="connect-copy">
                <p className="eyebrow">{t.connectKicker}</p>
                <h2>{t.connectTitle}</h2>
                <p>{t.connectBody}</p>
              </div>
              <div className="connect-actions">
                <a
                  className="connect-card connect-card-primary"
                  href={whatsappUrl(lang === "ar" ? "مرحباً، أريد الاستفسار عن منتجات المليجي للديكور" : "Hello, I would like to ask about Elmelegi decorations products")}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={22} aria-hidden="true" />
                  <span>{t.whatsapp}</span>
                </a>
                <a className="connect-card" href="tel:+201043469147">
                  <Phone size={22} aria-hidden="true" />
                  <span>{t.call}</span>
                  <b dir="ltr">+20 104 346 9147</b>
                </a>
                {socialLinks.map((link) => (
                  <a className="connect-card" key={link.key} href={link.href} target="_blank" rel="noreferrer">
                    {link.key === "instagram" ? <InstagramIcon size={22} /> : <FacebookIcon size={22} />}
                    <span>{link.label}</span>
                  </a>
                ))}
              </div>
            </div>

            <div className="location-block">
              <div className="location-bar">
                <p className="location-address"><MapPin size={22} aria-hidden="true" /><span>{t.address}</span></p>
                <a className="button button-primary" href={mapsDirectionsUrl} target="_blank" rel="noreferrer"><Navigation size={18} /> {t.directions}</a>
              </div>
              <div className="map-wrap">
                <iframe title={lang === "ar" ? "موقع معرض المليجي للديكور على الخريطة" : "Elmelegi decorations location on the map"} src={mapsEmbedUrl(lang)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} />
    </div>
  );
}
