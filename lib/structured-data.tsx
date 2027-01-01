import type { CatalogProduct, Language } from "@/lib/catalog";
import { copy, familyNames } from "@/lib/i18n";
import { mapsDirectionsUrl, shopCoordinates } from "@/lib/location";
import { absoluteUrl, siteUrl } from "@/lib/site";
import { socialLinks } from "@/lib/social";

const PHONE = "+201043469147";

/**
 * LocalBusiness markup for the shop — the address, coordinates and map link are
 * published on the site, and `sameAs` points at the social profiles, which is
 * what ties the site to them in search results.
 */
export function brandJsonLd(lang: Language) {
  const isArabic = lang === "ar";
  return {
    "@context": "https://schema.org",
    "@type": "HomeGoodsStore",
    "@id": `${siteUrl}/#organization`,
    name: isArabic ? "المليجي للديكور" : "Elmelegi decorations",
    description: isArabic
      ? "المليجي للديكور: أبواب مصفحة وأبواب داخلية وباركيه وأرضيات خشبية وتجاليد حوائط."
      : "Elmelegi decorations armored doors, interior doors, parquet, wood flooring and wall panels.",
    url: absoluteUrl(`/${lang}`),
    telephone: PHONE,
    image: absoluteUrl("/brand/elmelegi-share-v2.jpg"),
    logo: absoluteUrl("/brand/elmelegi-logo-v2.png"),
    sameAs: socialLinks.map((link) => link.href),
    address: {
      "@type": "PostalAddress",
      streetAddress: copy[lang].address,
      addressLocality: isArabic ? "القاهرة" : "Cairo",
      addressCountry: "EG",
    },
    geo: { "@type": "GeoCoordinates", latitude: shopCoordinates.lat, longitude: shopCoordinates.lng },
    hasMap: mapsDirectionsUrl,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: PHONE,
      contactType: isArabic ? "خدمة العملاء" : "customer service",
      availableLanguage: ["ar", "en"],
    },
    areaServed: { "@type": "Country", name: isArabic ? "مصر" : "Egypt" },
  };
}

/** Product markup for a single catalog item. No price is published, so no offers node. */
export function productJsonLd(product: CatalogProduct, lang: Language) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${familyNames[lang][product.family]} ${product.name[lang]}`,
    sku: product.code,
    category: product.categoryName[lang],
    image: absoluteUrl(product.image),
    description: product.description[lang],
    url: absoluteUrl(`/${lang}/product/${product.slug}`),
    brand: { "@type": "Brand", name: lang === "ar" ? "المليجي للديكور" : "Elmelegi decorations" },
    seller: { "@id": `${siteUrl}/#organization` },
  };
}

/** Renders a JSON-LD script tag. Safe for static rendering. */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
