"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ComponentProps } from "react";

/** Warm the product the shopper is considering, without downloading every card's page. */
export function ProductLink(props: ComponentProps<typeof Link>) {
  const router = useRouter();
  const prefetched = useRef(false);
  const warm = () => {
    if (prefetched.current || typeof props.href !== "string") return;
    prefetched.current = true;
    router.prefetch(props.href);
  };
  return <Link {...props} prefetch={false} onMouseEnter={warm} onFocus={warm} />;
}
