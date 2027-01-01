"use client";

import Link from "next/link";
import { MapPin, Menu, MessageCircle, Phone, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CatalogSearch } from "@/components/CatalogSearch";
import { FacebookIcon, InstagramIcon } from "@/components/SocialIcons";
import { ResilientImage as Image } from "@/components/ResilientImage";
import type { Language } from "@/lib/catalog";
import { copy, whatsappUrl } from "@/lib/i18n";
import { mapsDirectionsUrl } from "@/lib/location";
import { socialLinks } from "@/lib/social";
import { useDismissOnOutside } from "@/lib/use-dismiss-on-outside";


function subscribeToQuery(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener("elmelegi:filters", listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener("elmelegi:filters", listener);
  };
}

export function SiteHeader({ lang, alternatePath }: { lang: Language; alternatePath?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const t = copy[lang];

  // Tapping the page behind the open mobile menu should close it. The panel is a
  // DOM child of <header>, so the whole header is the "inside" region.
  const headerRef = useRef<HTMLElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  useDismissOnOutside(open, headerRef, closeMenu);
  const otherLang = lang === "ar" ? "en" : "ar";
  const query = useSyncExternalStore(subscribeToQuery, () => window.location.search, () => "");
  const translatedPath = (alternatePath || pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${otherLang}`)).split("?")[0] + query;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  const nav = [
    [t.nav.home, `/${lang}`],
    [t.nav.products, `/${lang}/products`],
    [t.nav.armored, `/${lang}/category/armored`],
    [t.nav.interior, `/${lang}/category/interior`],
    [t.nav.handles, `/${lang}/category/handles`],
    [t.nav.flooring, `/${lang}/category/flooring`],
    [t.nav.panels, `/${lang}/category/panels`],
    [t.nav.connect, `/${lang}#connect`],
  ];

  return (
    <header className="site-header" ref={headerRef}>
      <div className="header-contact-bar">
        <div className="shell header-contact-inner">
          <a className="header-contact" href={mapsDirectionsUrl} target="_blank" rel="noreferrer">
            <MapPin size={14} /> <span>{t.area}</span>
          </a>
          <a className="header-contact" href="tel:+201043469147">
            <Phone size={14} /> <span dir="ltr">+20 104 346 9147</span>
          </a>
          <div className="header-social">
            {socialLinks.map((link) => (
              <a
                className="header-contact header-social-link"
                key={link.key}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                aria-label={link.label}
                title={link.label}
              >
                {link.key === "instagram" ? <InstagramIcon size={15} /> : <FacebookIcon size={15} />}
              </a>
            ))}
          </div>
        </div>
      </div>
      <div className="shell header-inner">
        <Link className="brand" href={`/${lang}`} onClick={() => setOpen(false)}>
          <Image src="/brand/elmelegi-logo-v2.svg" unoptimized alt="" width={52} height={52} priority />
          <span>{t.brand}</span>
        </Link>

        <nav className={open ? "primary-nav is-open" : "primary-nav"} aria-label={lang === "ar" ? "التنقل الرئيسي" : "Main navigation"}>
          {nav.map(([label, href]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>
          ))}
          <a
            className="nav-whatsapp"
            href={whatsappUrl(lang === "ar" ? "مرحباً، أريد الاستفسار عن منتجات المليجي للديكور" : "Hello, I would like to ask about Elmelegi decorations products")}
            target="_blank"
            rel="noreferrer"
            aria-label={t.whatsapp}
          >
            <MessageCircle size={18} aria-hidden="true" /> <span>{t.whatsapp}</span>
          </a>
        </nav>

        <div className="header-actions">
          <CatalogSearch key={pathname} lang={lang} />
          <Link
            className="language-link"
            href={translatedPath || `/${otherLang}`}
            hrefLang={otherLang}
            lang={otherLang}
            dir={otherLang === "ar" ? "rtl" : "ltr"}
            aria-label={lang === "ar" ? "Switch to English" : "التبديل إلى العربية"}
            title={lang === "ar" ? "Switch to English" : "التبديل إلى العربية"}
          >
            {lang === "ar" ? "English" : "العربية"}
          </Link>
          <button className="menu-button" type="button" aria-label={t.menu} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>
    </header>
  );
}
