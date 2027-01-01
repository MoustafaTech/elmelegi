"use client";

import { Check, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import type { CatalogDisplayCategory, CatalogDisplayProduct, Family, Language } from "@/lib/catalog";
import { filterCatalogProducts, groupCatalogProducts, normalizeCatalogFilters } from "@/lib/catalog-filters";
import { copy, familyNames, productCountLabel } from "@/lib/i18n";
import { useCollapsedCatalogGroups } from "@/lib/use-collapsed-catalog-groups";
import { useDismissOnOutside } from "@/lib/use-dismiss-on-outside";

type CatalogExplorerProps = {
  lang: Language;
  products: CatalogDisplayProduct[];
  categories: CatalogDisplayCategory[];
  initialFilters?: string[];
  basePath?: string;
  showProductTypes?: boolean;
  groupByCollection?: boolean;
};

const catalogFamilies: Family[] = ["armored", "interior", "handles", "flooring", "panels"];
const emptyFilters: string[] = [];

export function CatalogExplorer({
  lang,
  products,
  categories,
  initialFilters = emptyFilters,
  basePath = `/${lang}/products`,
  showProductTypes = true,
  groupByCollection = false,
}: CatalogExplorerProps) {
  const normalizedInitialFilters = useMemo(
    () => normalizeCatalogFilters(initialFilters, categories, showProductTypes),
    [categories, initialFilters, showProductTypes],
  );
  const [selectedFilters, setSelectedFilters] = useState(() => normalizedInitialFilters);
  const t = copy[lang];

  // Filters live in the URL query, but reading them on the server would force these pages
  // to render on every request. Instead the server prerenders the unfiltered grid — which
  // is also what crawlers should see — and the browser narrows it down once mounted.
  useEffect(() => {
    function syncWithBrowserHistory() {
      const historyFilters = new URLSearchParams(window.location.search).getAll("filter");
      // Only let the query override the server-supplied default when it actually carries filters,
      // so pages that seed a filter from their route (collections) keep working.
      if (historyFilters.length === 0) {
        setSelectedFilters(normalizedInitialFilters);
        return;
      }
      setSelectedFilters(normalizeCatalogFilters(historyFilters, categories, showProductTypes));
    }

    syncWithBrowserHistory();
    window.addEventListener("popstate", syncWithBrowserHistory);
    return () => window.removeEventListener("popstate", syncWithBrowserHistory);
  }, [categories, normalizedInitialFilters, showProductTypes]);

  const visibleProducts = useMemo(
    () => filterCatalogProducts(products, selectedFilters),
    [products, selectedFilters],
  );

  const collectionOptions = useMemo(() => {
    const selectedFamilies = new Set(selectedFilters.filter((filter) => catalogFamilies.includes(filter as Family)));
    return selectedFamilies.size > 0
      ? categories.filter((category) => selectedFamilies.has(category.family))
      : categories;
  }, [categories, selectedFilters]);

  // Interior doors shows its two collections by default; other catalogues
  // group only when multiple filters are active.
  const groups = useMemo(
    () => groupCatalogProducts(visibleProducts, groupByCollection && selectedFilters.length === 0 ? categories.map((category) => category.slug) : selectedFilters),
    [visibleProducts, selectedFilters, groupByCollection, categories],
  );

  const groupIdPrefix = useId();

  // The filter menus are native <details>, so their open state lives on the DOM.
  // Mirror "is anything open" into React only so the dismiss listener can be
  // bound while a menu is showing and unbound the rest of the time.
  const filterActionsRef = useRef<HTMLDivElement>(null);
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);

  const syncFilterMenuState = useCallback(() => {
    setIsFilterMenuOpen(Boolean(filterActionsRef.current?.querySelector("details[open]")));
  }, []);

  const closeFilterMenus = useCallback(() => {
    filterActionsRef.current
      ?.querySelectorAll<HTMLDetailsElement>("details[open]")
      .forEach((element) => {
        element.open = false;
      });
    setIsFilterMenuOpen(false);
  }, []);

  useDismissOnOutside(isFilterMenuOpen, filterActionsRef, closeFilterMenus);

  // Which sections are folded away. The state carries the filter set it belongs
  // to, so changing filters starts every section expanded again without needing
  // an effect to reset it.
  //
  // It is mirrored into sessionStorage under the page + filter combination.
  // Opening a product unmounts this component, so React state alone is lost by
  // the time the shopper comes back; the storage copy is what lets the page
  // reappear exactly as they left it. sessionStorage rather than local: the
  // memory belongs to this tab's browsing session, not to the device forever.
  const filterScope = selectedFilters.join("|");
  const storageKey = `elmelegi:collapsed:${basePath}?${filterScope}`;
  const { collapsedGroups, toggleGroup } = useCollapsedCatalogGroups(storageKey);

  // Scroll position. The browser does restore it on back, but it does so before
  // this component has filtered and grouped the grid, while the page is still
  // the short server-rendered version — so the restored offset is clamped and
  // the shopper lands at the top. Record where they were when they leave, and
  // put them back only after the grouped layout has been committed and laid out.
  const scrollKey = `elmelegi:scroll:${basePath}?${filterScope}`;
  const restoredScrollRef = useRef<string | null>(null);
  const restoringRef = useRef(false);

  useEffect(() => {
    const save = () => {
      try {
        window.sessionStorage.setItem(scrollKey, String(Math.round(window.scrollY)));
      } catch {
        // Nothing to do without storage.
      }
    };
    // Save continuously while scrolling, not at unmount: by the time this
    // component unmounts for a product page, Next has already scrolled the
    // window to the top for the new route, and the cleanup would record 0.
    // Throttled to one write per frame so a long flick stays cheap.
    let frame = 0;
    let leaving = false;
    const onScroll = () => {
      if (leaving || frame) return;
      // Ignore the restore's own programmatic scrolls; only record real movement.
      if (restoringRef.current) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!leaving) save();
      });
    };
    // The moment a product link is pressed, stop listening. Next scrolls the
    // window to the top for the new route a few frames later, and that jump
    // fires a scroll event that would otherwise overwrite the real position
    // with 0 — which is exactly what was happening.
    const onLeave = (event: Event) => {
      const target = event.target as Element | null;
      if (!target?.closest("a[href]")) return;
      leaving = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      save();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    document.addEventListener("pointerdown", onLeave, true);
    document.addEventListener("click", onLeave, true);
    // No save on mount: at this point the window is at 0 and the stored value is
    // the one the restore below still needs. Writing here clobbered it with 0.
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("pointerdown", onLeave, true);
      document.removeEventListener("click", onLeave, true);
    };
  }, [scrollKey]);

  // This component owns scroll restoration on these routes, so the browser's
  // must be off: it replays the raw offset the shopper reached on the *previous*
  // layout, and on a cold cache that can land somewhere else once images have
  // given the grid its final height. The two fight, and the browser's runs last.
  useEffect(() => {
    if (!("scrollRestoration" in window.history)) return;
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  useEffect(() => {
    if (restoredScrollRef.current === scrollKey) return;
    let target: number | null = null;
    try {
      const stored = window.sessionStorage.getItem(scrollKey);
      if (stored !== null) target = Number(stored);
    } catch {
      target = null;
    }
    restoredScrollRef.current = scrollKey;
    if (target === null || !Number.isFinite(target) || target <= 0) return;
    const top = target;
    // Scroll instantly — a smooth glide back to where they already were reads as
    // a bug. Then hold the position for a moment: on a cold cache, images above
    // the fold finish loading after the restore and push the page down, moving
    // the shopper off the card they were looking at. Re-pin on each frame until
    // the document stops growing, or the shopper scrolls themselves.
    let frame = 0;
    let lastHeight = 0;
    let settled = 0;
    let cancelled = false;
    const started = performance.now();
    const onUserScroll = () => {
      cancelled = true;
    };
    restoringRef.current = true;
    const pin = () => {
      if (cancelled) {
        restoringRef.current = false;
        return;
      }
      window.scrollTo({ top, behavior: "instant" });
      const height = document.documentElement.scrollHeight;
      settled = height === lastHeight ? settled + 1 : 0;
      lastHeight = height;
      // Stop after the layout has been stable for 10 frames or after 1.5s.
      if (settled < 10 && performance.now() - started < 1500) frame = requestAnimationFrame(pin);
      else {
        restoringRef.current = false;
        window.removeEventListener("wheel", onUserScroll);
      }
    };
    // Only a deliberate gesture cancels the pin; our own scrollTo does not fire wheel/touch.
    window.addEventListener("wheel", onUserScroll, { passive: true, once: true });
    window.addEventListener("touchmove", onUserScroll, { passive: true, once: true });
    frame = requestAnimationFrame(() => requestAnimationFrame(pin));
    return () => {
      cancelled = true;
      restoringRef.current = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("wheel", onUserScroll);
      window.removeEventListener("touchmove", onUserScroll);
    };
  }, [scrollKey, groups]);

  function labelFor(filter: string) {
    if (catalogFamilies.includes(filter as Family)) return familyNames[lang][filter as Family];
    return categories.find((category) => category.slug === filter)?.[lang] || filter;
  }

  function commitFilters(nextFilters: string[]) {
    const normalized = normalizeCatalogFilters(nextFilters, categories, showProductTypes);
    setSelectedFilters(normalized);
    const params = new URLSearchParams();
    normalized.forEach((filter) => params.append("filter", filter));
    const href = `${basePath}${params.size ? `?${params.toString()}` : ""}`;
    // Next supports the native history API: keep filters/bookmarks in sync without
    // downloading and hydrating the whole catalogue again.
    window.history.pushState(null, "", href);
    window.dispatchEvent(new Event("elmelegi:filters"));
  }

  function toggleFilter(filter: string) {
    commitFilters(
      selectedFilters.includes(filter)
        ? selectedFilters.filter((selected) => selected !== filter)
        : [...selectedFilters, filter],
    );
  }

  return (
    <div className="catalog-explorer">
      <section className="catalog-filter-toolbar" aria-label={t.filterProducts}>
        <div className="catalog-filter-actions" ref={filterActionsRef}>
        {showProductTypes && (
          <details className="catalog-filter-dropdown" onToggle={syncFilterMenuState}>
            <summary><SlidersHorizontal size={16} aria-hidden="true" /><span>{t.productTypes}</span><ChevronDown size={15} aria-hidden="true" /></summary>
            <div className="catalog-filter-menu">
              {catalogFamilies.map((family) => {
                const active = selectedFilters.includes(family);
                return (
                  <button type="button" key={family} className={active ? "catalog-filter-option is-selected" : "catalog-filter-option"} aria-pressed={active} onClick={() => toggleFilter(family)}>
                    <span>{familyNames[lang][family]}</span>
                    {active && <Check size={16} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </details>
        )}

          <details className="catalog-filter-dropdown" onToggle={syncFilterMenuState}>
            <summary><span>{t.collections}</span><ChevronDown size={15} aria-hidden="true" /></summary>
            <div className="catalog-filter-menu catalog-filter-menu-wide">
            {collectionOptions.map((category) => {
              const active = selectedFilters.includes(category.slug);
              return (
                <button type="button" key={category.slug} className={active ? "catalog-filter-option is-selected" : "catalog-filter-option"} aria-pressed={active} onClick={() => toggleFilter(category.slug)}>
                  <span>{category[lang]}</span>
                  {active && <Check size={16} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          </details>
        </div>

        {selectedFilters.length > 0 && (
          <div className="selected-filter-area" aria-label={t.selectedFilters}>
            <div className="active-filter-row">
              {selectedFilters.map((filter) => (
                <button type="button" className="active-filter-chip" key={filter} onClick={() => toggleFilter(filter)} aria-label={`${t.clearFilter}: ${labelFor(filter)}`}>
                  <span>{labelFor(filter)}</span>
                  <X size={17} aria-hidden="true" />
                </button>
              ))}
              {selectedFilters.length > 1 && <button type="button" className="clear-all-filters" onClick={() => commitFilters([])}>{t.clearAllFilters}</button>}
            </div>
          </div>
        )}
      </section>

      {/* Announce the count rather than the grid: a live region wrapping 294 cards
          makes a screen reader read the whole catalogue out on every filter change. */}
      <p className="filtered-product-status" role="status" aria-live="polite">
        {productCountLabel(visibleProducts.length, lang)}
      </p>

      {groups.length > 0 ? (
        <div className="filter-group-list">
          {groups.map((group, groupIndex) => {
            const isOpen = !collapsedGroups.includes(group.key);
            const panelId = `${groupIdPrefix}-${group.key}`;
            return (
              <section className="filter-group" key={group.key}>
                <h2 className="filter-group-heading">
                  <button
                    type="button"
                    className={isOpen ? "filter-group-toggle is-open" : "filter-group-toggle"}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleGroup(group.key)}
                  >
                    <ChevronDown className="filter-group-chevron" size={17} aria-hidden="true" />
                    <span className="filter-group-name">{labelFor(group.key)}</span>
                    <span className="filter-group-count">{productCountLabel(group.products.length, lang)}</span>
                  </button>
                </h2>
                <div className="product-grid" id={panelId} hidden={!isOpen}>
                  {group.products.map((product, index) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      lang={lang}
                      priority={groupIndex === 0 && index < 4}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="filtered-product-grid">
          <div className="product-grid">
            {visibleProducts.map((product, index) => <ProductCard key={product.id} product={product} lang={lang} priority={index < 4} />)}
          </div>
        </div>
      )}
    </div>
  );
}
