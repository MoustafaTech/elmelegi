/**
 * Canonical public origin for the site.
 *
 * Everything that emits an absolute URL — metadataBase, canonical links, Open Graph
 * images, the sitemap and robots.txt — reads from here so the whole site agrees on
 * one address. Override with NEXT_PUBLIC_SITE_URL for a staging origin.
 */
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.elmelegi.com";

/** Absolute URL for a same-origin path, e.g. absoluteUrl("/ar") -> "https://www.elmelegi.com/ar". */
export function absoluteUrl(path: string) {
  return new URL(path, siteUrl).toString();
}
