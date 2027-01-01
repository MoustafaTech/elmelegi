"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { ResilientImage as Image } from "@/components/ResilientImage";
import searchIndexData from "@/data/search-index.json";
import type { Language } from "@/lib/catalog";
import { imageBlurDataUrl } from "@/lib/images";
import { copy, familyNames } from "@/lib/i18n";
import { searchProducts, type SearchableProduct } from "@/lib/search";
import { acquireBodyScrollLock } from "@/lib/body-scroll-lock";

const quickSearches = {
  ar: ["أبواب مصفحة", "أبواب داخلية", "باركيه", "AGT"],
  en: ["Armored doors", "Interior doors", "Flooring", "AGT"],
} as const;
const searchIndex = searchIndexData as SearchableProduct[];

export function CatalogSearch({ lang }: { lang: Language }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const t = copy[lang];
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const deferredQuery = useDeferredValue(query);
  const allResults = useMemo(() => searchProducts(searchIndex, deferredQuery, lang), [deferredQuery, lang]);
  const visibleResults = allResults.slice(0, 7);

  useEffect(() => {
    function handleGlobalKeydown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleGlobalKeydown);
    return () => window.removeEventListener("keydown", handleGlobalKeydown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const releaseScrollLock = acquireBodyScrollLock();
    const trigger = triggerRef.current;
    const obscuredElements = Array.from(document.querySelectorAll<HTMLElement>(
      ".site > main, .site > footer, .site-header .header-contact, .site-header .brand, .site-header .primary-nav, .site-header .language-link, .site-header .menu-button, .site-header .search-trigger",
    ));
    const previousInert = obscuredElements.map((element) => element.inert);
    obscuredElements.forEach((element) => { element.inert = true; });
    window.requestAnimationFrame(() => inputRef.current?.focus());

    function trapFocus(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const dialog = document.querySelector<HTMLElement>(".catalog-search-dialog");
      const focusable = dialog ? Array.from(dialog.querySelectorAll<HTMLElement>("button:not([disabled]), input, a[href]")) : [];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", trapFocus);
    return () => {
      releaseScrollLock();
      obscuredElements.forEach((element, index) => { element.inert = previousInert[index]; });
      window.removeEventListener("keydown", trapFocus);
      trigger?.focus();
    };
  }, [open]);

  function closeSearch() {
    setOpen(false);
  }

  function navigateTo(href: string) {
    router.push(href);
    setOpen(false);
  }

  function navigateToProduct(index: number) {
    const result = visibleResults[index];
    if (!result) return;
    navigateTo(`/${lang}/product/${result.product.slug}`);
  }

  function handleInputKeydown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, visibleResults.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && visibleResults.length > 0) {
      event.preventDefault();
      navigateToProduct(activeIndex);
    }
  }

  return (
    <>
      <button ref={triggerRef} className="search-trigger" type="button" onClick={() => setOpen(true)} aria-label={t.search}>
        <Search size={18} /> <span>{t.search}</span><kbd>⌘K</kbd>
      </button>

      {open && (
        <div className="catalog-search-dialog" role="dialog" aria-modal="true" aria-labelledby="catalog-search-title" dir={lang === "ar" ? "rtl" : "ltr"}>
          <button className="catalog-search-backdrop" type="button" onClick={closeSearch} aria-label={t.searchClose} />
          <div className="catalog-search-panel">
            <div className="search-panel-head">
              <div>
                <h2 id="catalog-search-title">{t.searchTitle}</h2>
              </div>
              <button className="search-close" type="button" onClick={closeSearch} aria-label={t.searchClose}><X size={23} /></button>
            </div>

            <div className="search-input-wrap">
              <Search size={24} aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                inputMode="search"
                role="searchbox"
                value={query}
                onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
                onKeyDown={handleInputKeydown}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                aria-controls="catalog-search-results"
                aria-activedescendant={visibleResults[activeIndex] ? `search-result-${visibleResults[activeIndex].product.id}` : undefined}
                autoComplete="off"
              />
              {query && <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label={t.searchClear}><X size={18} /></button>}
            </div>

            {!query.trim() ? (
              <div className="search-start">
                <p>{t.searchQuickLinks}</p>
                <div className="search-quick-links">
                  {quickSearches[lang].map((item) => <button type="button" key={item} onClick={() => setQuery(item)}>{item}</button>)}
                </div>
                <span>{t.searchHint}</span>
              </div>
            ) : visibleResults.length > 0 ? (
              <div className="search-results" id="catalog-search-results" role="listbox" aria-label={t.searchResults}>
                <div className="search-results-meta"><span>{t.searchResults}</span></div>
                {visibleResults.map(({ product }, index) => (
                  <Link
                    id={`search-result-${product.id}`}
                    role="option"
                    aria-selected={activeIndex === index}
                    className={activeIndex === index ? "search-result is-active" : "search-result"}
                    key={product.id}
                    href={`/${lang}/product/${product.slug}`}
                    onClick={() => window.setTimeout(closeSearch, 0)}
                    onMouseEnter={() => setActiveIndex(index)}
                  >
                    <span className="search-result-image"><Image src={product.image} alt="" fill sizes="76px" placeholder="blur" blurDataURL={imageBlurDataUrl} /></span>
                    <span className="search-result-copy">
                      <small>{familyNames[lang][product.family]} · {product.categoryName[lang]}</small>
                      <strong dir="ltr">{product.name[lang]}</strong>
                      <em>{t.model}: <b dir="ltr">{product.code}</b></em>
                    </span>
                    <Arrow size={19} />
                  </Link>
                ))}
                <Link className="search-view-all" href={`/${lang}/search?q=${encodeURIComponent(query.trim())}`} onClick={() => window.setTimeout(closeSearch, 0)}>
                  {t.searchViewAll} <Arrow size={18} />
                </Link>
              </div>
            ) : (
              <div className="search-empty" id="catalog-search-results">
                <Search size={30} />
                <h3>{t.searchNoResults}</h3>
                <p>{t.searchNoResultsBody}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
