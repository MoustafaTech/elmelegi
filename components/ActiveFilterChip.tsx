import Link from "next/link";
import { X } from "lucide-react";
import type { Language } from "@/lib/catalog";
import { copy } from "@/lib/i18n";

type ActiveFilterChipProps = {
  lang: Language;
  label: string;
};

export function ActiveFilterChip({ lang, label }: ActiveFilterChipProps) {
  return (
    <div className="active-filter-row">
      <Link
        className="active-filter-chip"
        href={`/${lang}/products`}
        aria-label={`${copy[lang].clearFilter}: ${label}`}
      >
        <span>{label}</span>
        <X size={17} aria-hidden="true" />
      </Link>
    </div>
  );
}
