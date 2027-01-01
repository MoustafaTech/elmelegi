"use client";

import { usePathname } from "next/navigation";

type SkeletonVariant = "home" | "catalog" | "product";

function SkeletonHeader() {
  return (
    <div className="loading-header" aria-hidden="true">
      <div className="loading-header-contact">
        <div className="shell"><span className="loading-block" /><span className="loading-block" /></div>
      </div>
      <div className="shell loading-header-inner">
        <span className="loading-brand-mark loading-block" />
        <span className="loading-brand-name loading-block" />
        <div className="loading-nav">
          <span className="loading-block" />
          <span className="loading-block" />
          <span className="loading-block" />
          <span className="loading-block" />
        </div>
        <span className="loading-header-action loading-block" />
      </div>
    </div>
  );
}

function LoadingCards({ count = 4 }: { count?: number }) {
  return (
    <div className="loading-card-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="loading-card" key={index}>
          <span className="loading-card-image loading-block" />
          <div className="loading-card-copy">
            <div className="loading-card-text">
              <span className="loading-card-kicker loading-block" />
              <span className="loading-card-title loading-block" />
              <span className="loading-card-meta loading-block" />
            </div>
            <span className="loading-card-action loading-block" />
          </div>
        </div>
      ))}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <>
      <section className="loading-home-hero" aria-hidden="true">
        <div className="shell loading-home-grid">
          <div className="loading-home-copy">
            <span className="loading-line loading-line-title loading-block" />
            <span className="loading-line loading-line-title is-narrow loading-block" />
            <span className="loading-line loading-line-body loading-block" />
            <span className="loading-line loading-line-body is-narrow loading-block" />
            <div className="loading-actions"><span className="loading-block" /><span className="loading-block" /></div>
          </div>
          <div className="loading-hero-visual"><span className="loading-hero-image loading-block" /></div>
        </div>
      </section>
      <section className="loading-content-section">
        <div className="shell">
          <span className="loading-section-kicker loading-block" />
          <span className="loading-section-title loading-block" />
          <LoadingCards />
        </div>
      </section>
    </>
  );
}

function CatalogSkeleton() {
  return (
    <>
      <section className="loading-page-intro page-intro-simple" aria-hidden="true">
        <div className="shell"><span className="loading-page-title loading-block" /></div>
      </section>
      <section className="loading-content-section">
        <div className="shell">
          <div className="loading-filter-toolbar" aria-hidden="true">
            <span className="loading-block" /><span className="loading-block" />
          </div>
          <LoadingCards count={8} />
        </div>
      </section>
    </>
  );
}

function ProductSkeleton() {
  return (
    <section className="loading-product-section">
      <div className="shell">
        <div className="loading-breadcrumbs" aria-hidden="true"><span className="loading-block" /><span className="loading-block" /><span className="loading-block" /></div>
        <div className="loading-product-grid" aria-hidden="true">
          <span className="loading-product-image loading-block" />
          <div className="loading-product-copy">
            <span className="loading-section-kicker loading-block" />
            <span className="loading-product-title loading-block" />
            <span className="loading-product-title is-short loading-block" />
            <div className="loading-product-meta"><span className="loading-block" /><span className="loading-block" /></div>
            <span className="loading-copy-line loading-block" />
            <span className="loading-copy-line loading-block" />
            <span className="loading-copy-line is-short loading-block" />
            <div className="loading-actions"><span className="loading-block" /><span className="loading-block" /></div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LoadingSkeleton({ variant, lang, ratio = "4 / 5" }: { variant: SkeletonVariant; lang: "ar" | "en"; ratio?: string }) {
  const label = lang === "ar" ? "جاري تحميل الصفحة" : "Loading page";
  return (
    <div
      className="route-loading"
      dir={lang === "ar" ? "rtl" : "ltr"}
      style={{ "--ratio": ratio } as React.CSSProperties}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <span className="sr-only">{label}</span>
      <SkeletonHeader />
      <main>
        {variant === "home" ? <HomeSkeleton /> : variant === "product" ? <ProductSkeleton /> : <CatalogSkeleton />}
      </main>
    </div>
  );
}

export function RouteLoadingSkeleton() {
  const pathname = usePathname();
  const lang = pathname.startsWith("/en") ? "en" : "ar";
  const isHome = /^\/(ar|en)\/?$/.test(pathname);
  const variant: SkeletonVariant = isHome ? "home" : pathname.includes("/product/") ? "product" : "catalog";
  return <LoadingSkeleton variant={variant} lang={lang} />;
}
