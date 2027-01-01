import type { ImageLoaderProps } from "next/image";
import manifestData from "@/data/responsive-images.json";

const manifest = manifestData as Record<string, { hash: string; width: number }>;

export default function responsiveImageLoader({ src, width }: ImageLoaderProps) {
  const variants = manifest[src];
  if (!variants) return src;
  const sizes = [64, 96, 256, 384, 640, 960, 1200, 1536].filter(size => size < variants.width);
  sizes.push(variants.width);
  const size = sizes.find(size => size >= width) ?? variants.width;
  return `/catalog/responsive/${variants.hash}-${size}.webp`;
}
