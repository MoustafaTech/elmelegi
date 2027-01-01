"use client";

import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import type { Language } from "@/lib/catalog";
import { flooringOriginLabel, productCountLabel } from "@/lib/i18n";
import { useCollapsedCatalogGroups } from "@/lib/use-collapsed-catalog-groups";

export function FlooringSection({ lang, brand, name, country, count, basePath, children }: {
  lang: Language;
  brand: string;
  name: string;
  country?: "tr" | "de";
  count: number;
  basePath: string;
  children: ReactNode;
}) {
  const { collapsedGroups, toggleGroup } = useCollapsedCatalogGroups(`elmelegi:collapsed:${basePath}?`);
  const isOpen = !collapsedGroups.includes(brand);
  const panelId = `${useId()}-${brand}`;
  const origin = flooringOriginLabel(country, lang);
  return <section className="agt-flooring agt-flooring-simple flooring-collapsible" aria-label={name} data-collapsed={!isOpen}>
    <div className="shell">
      <h2 className="filter-group-heading">
        <button type="button" className={`filter-group-toggle flooring-section-toggle${isOpen ? " is-open" : ""}`} aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggleGroup(brand)}>
          <ChevronDown className="filter-group-chevron" size={17} aria-hidden="true" />
          <span className="filter-group-name" dir="ltr">{name}</span>
          {origin && <span className="agt-origin">{origin}</span>}
          <span className="filter-group-count">{productCountLabel(count, lang)}</span>
        </button>
      </h2>
      <div className="product-grid agt-product-grid" id={panelId} hidden={!isOpen}>{children}</div>
    </div>
  </section>;
}
