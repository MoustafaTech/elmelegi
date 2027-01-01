"use client";

import { useEffect, useRef, useState } from "react";
import { LoadingSkeleton } from "@/components/RouteLoadingSkeleton";
import { acquireBodyScrollLock } from "@/lib/body-scroll-lock";

type PendingView = {
  lang: "ar" | "en";
  variant: "home" | "catalog" | "product";
};

function viewForPath(pathname: string): PendingView {
  const lang = pathname.startsWith("/en") ? "en" : "ar";
  const isHome = /^\/(ar|en)\/?$/.test(pathname);
  return {
    lang,
    variant: isHome ? "home" : pathname.includes("/product/") ? "product" : "catalog",
  };
}

export function NavigationLoading() {
  const [pendingView, setPendingView] = useState<PendingView | null>(null);
  const sourceMainRef = useRef<HTMLElement | null>(null);
  const targetLocationRef = useRef("");

  useEffect(() => {
    function startForInternalLink(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      sourceMainRef.current = document.querySelector<HTMLElement>(".site > main");
      targetLocationRef.current = `${url.pathname}${url.search}`;
      setPendingView(viewForPath(url.pathname));
    }

    document.addEventListener("click", startForInternalLink, true);
    return () => document.removeEventListener("click", startForInternalLink, true);
  }, []);

  useEffect(() => {
    if (!pendingView) return;
    const releaseScrollLock = acquireBodyScrollLock();
    document.body.setAttribute("aria-busy", "true");
    const sourceMain = sourceMainRef.current;
    const completionTimer = window.setInterval(() => {
      const reachedTarget = `${window.location.pathname}${window.location.search}` === targetLocationRef.current;
      if (reachedTarget || (sourceMain && !sourceMain.isConnected)) setPendingView(null);
    }, 50);
    const safetyTimer = window.setTimeout(() => setPendingView(null), 30000);

    return () => {
      window.clearInterval(completionTimer);
      window.clearTimeout(safetyTimer);
      releaseScrollLock();
      document.body.removeAttribute("aria-busy");
    };
  }, [pendingView]);

  if (!pendingView) return null;
  return (
    <div className="navigation-loading-overlay">
      <LoadingSkeleton variant={pendingView.variant} lang={pendingView.lang} />
    </div>
  );
}
