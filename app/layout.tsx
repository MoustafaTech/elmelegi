import type { Metadata } from "next";
import Script from "next/script";
import { Suspense } from "react";
import { MetaPixelEvents } from "@/components/MetaPixel";
import { META_PIXEL_ID } from "@/lib/meta-pixel";
import { DM_Sans, Noto_Kufi_Arabic } from "next/font/google";
import { NavigationLoading } from "@/components/NavigationLoading";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const notoKufi = Noto_Kufi_Arabic({
  variable: "--font-kufi",
  subsets: ["arabic"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "المليجي للديكور | أبواب مصفحة وداخلية وأرضيات خشبية",
  description: "المليجي للديكور: أبواب مصفحة وأبواب داخلية وباركيه وأرضيات خشبية وتجاليد حوائط.",
  openGraph: {
    title: "المليجي للديكور | باب يليق ببداية بيتك",
    description: "أبواب مصفحة وداخلية وأرضيات خشبية وتجاليد حوائط مختارة.",
    images: [{ url: "/brand/elmelegi-share-v2.jpg", width: 1200, height: 630, alt: "المليجي للديكور - أبواب وأرضيات" }],
    locale: "ar_EG",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "المليجي للديكور | باب يليق ببداية بيتك",
    description: "أبواب مصفحة وداخلية وأرضيات خشبية وتجاليد حوائط مختارة.",
    images: ["/brand/elmelegi-share-v2.jpg"],
  },
  icons: {
    icon: [
      { url: "/brand/elmelegi-favicon-v2.svg", type: "image/svg+xml" },
      { url: "/brand/elmelegi-icon-v2.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/brand/elmelegi-favicon-v2.svg",
    apple: "/brand/elmelegi-apple-icon-v2.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" data-scroll-behavior="smooth">
      <head>
        <Script id="meta-pixel-base" strategy="beforeInteractive">{`
          !function(f,b,e,v,n,t,s)
          {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};
          if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
          n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t,s)}(window,document,'script',
          'https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '${META_PIXEL_ID}');
        `}</Script>
      </head>
      <body className={`${dmSans.variable} ${notoKufi.variable}`}>
        <Suspense fallback={null}><MetaPixelEvents /></Suspense>
        <noscript>
          {/* Meta requires the original tracking URL, without image optimization. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img height="1" width="1" style={{ display: "none" }} alt=""
            src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`} />
        </noscript>
        <NavigationLoading />
        {children}
      </body>
    </html>
  );
}
