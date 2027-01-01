import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLanguage } from "@/lib/catalog";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLanguage(lang)) return {};

  return {
    title: lang === "ar" ? "الصفحة غير موجودة | المليجي للديكور" : "Page not found | Elmelegi decorations",
    robots: { index: false, follow: false },
  };
}

export default function MissingLocalizedPage() {
  notFound();
}
