import { Suspense } from "react";
import { LoadingSkeleton, RouteLoadingSkeleton } from "@/components/RouteLoadingSkeleton";

export default function LocalizedLoading() {
  return (
    <Suspense fallback={<LoadingSkeleton variant="catalog" lang="ar" />}>
      <RouteLoadingSkeleton />
    </Suspense>
  );
}
