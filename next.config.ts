import type { NextConfig } from "next";
import agtData from "./data/agt-flooring.json";
import retiredFlooring from "./data/retired-flooring-2026-10-05.json";
import retiredWpc from "./data/retired-wpc-doors-2026-10-30.json";
import catalogData from "./data/catalog.json";

const activeCategories = new Set(catalogData.categories.map(category => category.slug));
const activeProductSlugs = new Set(catalogData.products.map(product => product.slug));

// Assets under /catalog carry a version suffix in the filename (…-v2.webp, …-v6.webp),
// so a new render always means a new URL and these can be cached indefinitely.
const IMMUTABLE = "public, max-age=31536000, immutable";
// Everything else keeps a bounded TTL so replacing a file in place still propagates.
const REVALIDATE = "public, max-age=86400, stale-while-revalidate=604800";
const nextConfig: NextConfig = {
  images: {
    // Serve AVIF where the browser supports it; it is meaningfully smaller than WebP.
    formats: ["image/avif", "image/webp"],
    // Without this the optimizer inherits `max-age=0, must-revalidate` from /public and
    // browsers re-request every product image on every visit.
    minimumCacheTTL: 2592000, // 30 days
  },
  async redirects() {
    // The Egyptian armored door collection was folded into the Turkish one, which
    // changed 52 product slugs and retired one collection page. These keep the old
    // links working — they are in the sitemap, indexed by Google, and shared over
    // WhatsApp, so they have to keep resolving rather than 404.
    return [
      ...agtData.collections.map(collection => ({
        source: `/:lang(ar|en)/collection/${collection.slug}`,
        destination: "/:lang/collection/agt",
        permanent: true,
      })),
      ...retiredFlooring.categories.filter(category => !activeCategories.has(category.slug)).map(category => ({
        source: `/:lang(ar|en)/collection/${category.slug}`,
        destination: "/:lang/category/flooring",
        permanent: true,
      })),
      ...retiredFlooring.products.filter(product => !activeProductSlugs.has(product.slug)).map(product => ({
        source: `/:lang(ar|en)/product/${product.slug}`,
        destination: "/:lang/category/flooring",
        permanent: true,
      })),
      ...retiredWpc.products.filter(product => !activeProductSlugs.has(product.slug)).map(product => ({
        source: `/:lang(ar|en)/product/${product.slug}`,
        destination: "/:lang/collection/wpc-interior-doors",
        permanent: true,
      })),
      // Preserve links for wooden doors shown twice in the source catalogue.
      {
        source: "/:lang(ar|en)/product/wooden-interior-doors-913-170",
        destination: "/:lang/product/wooden-interior-doors-916-170",
        permanent: true,
      },
      {
        source: "/:lang(ar|en)/product/wooden-interior-doors-06-em",
        destination: "/:lang/product/wooden-interior-doors-752-47",
        permanent: true,
      },
      ...["cpl-interior-doors", "melamine-interior-doors", "pvc-interior-doors", "pvc-ukr-interior-doors"].flatMap((collection) => [
        { source: `/:lang(ar|en)/collection/${collection}`, destination: "/:lang/collection/wooden-interior-doors", permanent: true },
        { source: `/:lang(ar|en)/product/${collection}-:rest`, destination: "/:lang/collection/wooden-interior-doors", permanent: true },
      ]),
      {
        source: "/:lang(ar|en)/product/egyptian-armored-doors-:rest",
        destination: "/:lang/product/turkish-armored-doors-:rest",
        permanent: true,
      },
      {
        source: "/:lang(ar|en)/collection/egyptian-armored-doors",
        destination: "/:lang/collection/turkish-armored-doors",
        permanent: true,
      },
      // The fifty EA-001…EA-050 uploads were retired in favour of the five doors
      // elsalam actually sells. Their pages are gone, so the closest useful
      // destination is the collection rather than a 404. Only the uploads used an
      // "ea-" slug prefix, so the five kept models are not caught by this.
      {
        source: "/:lang(ar|en)/product/turkish-armored-doors-ea-:rest",
        destination: "/:lang/collection/turkish-armored-doors",
        permanent: true,
      },
      // The five elsalam models (610, 375, 324, 2412, 1422) were replaced by the
      // desktop renders on 2026-08-22. New codes are T-1xx so these exact slugs
      // can never collide with a live product.
      {
        source: "/:lang(ar|en)/product/turkish-armored-doors-:code(610-13|375-12|324-11|2412-14|1422-10)",
        destination: "/:lang/collection/turkish-armored-doors",
        permanent: true,
      },
      // T-128's source file was replaced on 2026-08-23; ids are source-hashed, so
      // its slug changed. Send the old one to the same door.
      {
        source: "/:lang(ar|en)/product/turkish-armored-doors-t-128-td650689",
        destination: "/:lang/product/turkish-armored-doors-t-128-tda504bf",
        permanent: true,
      },
      // T-129 (same door as T-150) and T-121 (same as T-170) were removed on 2026-08-23.
      {
        source: "/:lang(ar|en)/product/turkish-armored-doors-t-:code(121|129)-:rest",
        destination: "/:lang/collection/turkish-armored-doors",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      { source: "/catalog/:path*", headers: [{ key: "Cache-Control", value: IMMUTABLE }] },
      { source: "/brand/:path*", headers: [{ key: "Cache-Control", value: REVALIDATE }] },
      { source: "/backgrounds/:path*", headers: [{ key: "Cache-Control", value: REVALIDATE }] },
      { source: "/products/:path*", headers: [{ key: "Cache-Control", value: REVALIDATE }] },
      // Social crawlers fetch these directly; they never pass through the image optimizer.
      { source: "/og-brand.jpg", headers: [{ key: "Cache-Control", value: REVALIDATE }] },
      { source: "/favicon.svg", headers: [{ key: "Cache-Control", value: REVALIDATE }] },
    ];
  },
};

export default nextConfig;
