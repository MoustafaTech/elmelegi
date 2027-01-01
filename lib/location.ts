import type { Language } from "@/lib/catalog";

/**
 * Where the shop is. The coordinates are the exact pin from Google Maps —
 * the address text lives in lib/i18n.ts (`address`) so it can be translated.
 */
export const shopCoordinates = { lat: 30.05422, lng: 31.349825 } as const;

const point = `${shopCoordinates.lat},${shopCoordinates.lng}`;

export const mapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${point}`;

export function mapsEmbedUrl(lang: Language) {
  return `https://www.google.com/maps?q=${point}&z=16&hl=${lang}&output=embed`;
}
