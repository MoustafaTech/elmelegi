import { ProductLink as Link } from "@/components/ProductLink";
import { ProductImageBrand } from "@/components/ProductImageBrand";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ResilientImage as Image } from "@/components/ResilientImage";
import { imageAspectRatio, type CatalogDisplayProduct, type Language } from "@/lib/catalog";
import { imageBlurDataUrl } from "@/lib/images";
import { copy, familyNames } from "@/lib/i18n";

export function ProductCard({ product, lang, priority = false }: { product: CatalogDisplayProduct; lang: Language; priority?: boolean }) {
  const t = copy[lang];
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  return (
    <article className="product-card">
      <Link className="product-media" style={{ aspectRatio: imageAspectRatio(product) }} href={`/${lang}/product/${product.slug}`} aria-label={`${t.viewProduct}: ${product.name[lang]}`}>
        <Image src={product.image} alt={`${familyNames[lang][product.family]} ${product.name[lang]}`} fill sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 25vw" priority={priority} placeholder="blur" blurDataURL={imageBlurDataUrl} />
        <ProductImageBrand category={product.category} />
      </Link>
      <div className="product-card-copy">
        <div>
          {/* Sits under the image, never over it: with several filters active this
              is the only thing telling an armored door apart from a wall panel. */}
          <p className="product-card-tag" title={familyNames[lang][product.family]}>{product.categoryName[lang]}</p>
          {/* dir sits on the inline link, not the heading: on the heading it would
              also flip text-align to the left and pull the name out of line with
              the tag above and the code below. */}
          <h3><Link href={`/${lang}/product/${product.slug}`} dir={lang === "ar" && product.family === "flooring" ? "rtl" : "ltr"}>{product.name[lang]}</Link></h3>
          <span>{t.model}: <b dir="ltr">{product.code}</b></span>
        </div>
        <Link className="round-link" href={`/${lang}/product/${product.slug}`} aria-label={t.viewProduct}><Arrow size={19} /></Link>
      </div>
    </article>
  );
}
