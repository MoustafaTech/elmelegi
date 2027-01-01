"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ResilientImage as Image } from "@/components/ResilientImage";
import type { Language } from "@/lib/catalog";
import { copy } from "@/lib/i18n";

export default function NotFound() {
  const pathname = usePathname();
  const lang: Language = pathname.startsWith("/en") ? "en" : "ar";
  const t = copy[lang];
  const brandName = lang === "ar" ? "المليجي للديكور" : "Elmelegi decorations";

  useEffect(() => {
    document.title = lang === "ar" ? "الصفحة غير موجودة | المليجي للديكور" : "Page not found | Elmelegi decorations";
  }, [lang]);

  return (
    <main className="not-found-simple" dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="not-found-simple-content">
        <Link className="not-found-brand" href={`/${lang}`} aria-label={brandName}>
          <Image src="/brand/elmelegi-logo-v2.svg" unoptimized alt="" width={72} height={72} priority />
          <span>{brandName}</span>
        </Link>
        <p className="not-found-code">404</p>
        <h1 id="not-found-title">{t.notFoundTitle}</h1>
        <p>{t.notFoundBody}</p>
        <Link className="button button-primary" href={`/${lang}`}>
          {t.notFoundHome}
        </Link>
      </div>
    </main>
  );
}
