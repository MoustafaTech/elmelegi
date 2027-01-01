import Link from "next/link";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { ResilientImage as Image } from "@/components/ResilientImage";
import { FacebookIcon, InstagramIcon } from "@/components/SocialIcons";
import type { Language } from "@/lib/catalog";
import { copy, whatsappUrl } from "@/lib/i18n";
import { mapsDirectionsUrl } from "@/lib/location";
import { socialLinks } from "@/lib/social";

export function SiteFooter({ lang }: { lang: Language }) {
  const t = copy[lang];
  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div className="footer-brand">
          <Image src="/brand/elmelegi-logo-v2.svg" unoptimized width={70} height={70} alt="" />
          <div><strong>{t.brand}</strong><p>{t.footerSummary}</p></div>
        </div>
        <div className="footer-nav">
          <Link href={`/${lang}/products`}>{t.nav.products}</Link>
          <Link href={`/${lang}/category/armored`}>{t.nav.armored}</Link>
          <Link href={`/${lang}/category/interior`}>{t.nav.interior}</Link>
          <Link href={`/${lang}/category/handles`}>{t.nav.handles}</Link>
          <Link href={`/${lang}/category/flooring`}>{t.nav.flooring}</Link>
          <Link href={`/${lang}/category/panels`}>{t.nav.panels}</Link>
        </div>
        <div className="footer-contact">
          <a href="tel:+201043469147"><Phone size={17} /> <span dir="ltr">+20 104 346 9147</span></a>
          <a href={whatsappUrl(lang === "ar" ? "مرحباً، أريد الاستفسار عن منتجات المليجي للديكور" : "Hello, I would like to ask about Elmelegi decorations products")} target="_blank" rel="noreferrer"><MessageCircle size={17} /> WhatsApp</a>
          {socialLinks.map((link) => (
            <a key={link.key} href={link.href} target="_blank" rel="noreferrer">
              {link.key === "instagram" ? <InstagramIcon size={17} /> : <FacebookIcon size={17} />} {link.label}
            </a>
          ))}
          <a className="footer-location" href={mapsDirectionsUrl} target="_blank" rel="noreferrer"><MapPin size={17} /><span>{t.address}</span></a>
        </div>
      </div>
    </footer>
  );
}
