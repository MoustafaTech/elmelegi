"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

/** The base script initializes once; this tracks Next.js client-side navigation too. */
export function MetaPixelEvents() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const page = `${pathname}?${searchParams.toString()}`;
  const lastPage = useRef<string | null>(null);

  useEffect(() => {
    if (!window.fbq || lastPage.current === page) return;
    window.fbq("track", "PageView");
    lastPage.current = page;
  }, [page]);

  useEffect(() => {
    function trackContact(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      const url = new URL(link.href);
      const channel = url.protocol === "tel:" ? "phone"
        : url.hostname === "wa.me" || url.hostname === "api.whatsapp.com" ? "whatsapp"
        : null;
      if (channel) window.fbq?.("track", "Contact", { contact_channel: channel });
    }
    document.addEventListener("click", trackContact);
    return () => document.removeEventListener("click", trackContact);
  }, []);

  return null;
}
