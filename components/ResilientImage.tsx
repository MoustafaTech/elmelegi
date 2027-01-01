"use client";

import Image, { type ImageProps } from "next/image";
import responsiveImageLoader from "@/lib/responsive-image-loader";
import { useState } from "react";

/** Falls back to the original public asset if the regional image optimizer fails. */
export function ResilientImage({ onError, unoptimized, ...props }: ImageProps) {
  const [useDirectAsset, setUseDirectAsset] = useState(false);

  return (
    <Image
      key={useDirectAsset ? "direct" : "optimized"}
      {...props}
      loader={responsiveImageLoader}
      unoptimized={useDirectAsset || unoptimized}
      data-image-delivery={useDirectAsset ? "direct" : "optimized"}
      onError={(event) => {
        onError?.(event);
        if (!useDirectAsset) setUseDirectAsset(true);
      }}
    />
  );
}
