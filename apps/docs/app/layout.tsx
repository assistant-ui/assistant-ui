import "@/styles/globals.css";
import type { ReactNode } from "react";
import { localFont } from "@farm.js/core/font";
import { Provider } from "./provider";
import { SiteAssistant } from "@/components/pages/docs/assistant/site-assistant";
import { cn } from "@/lib/utils";
import { BASE_URL } from "@/lib/constants";
import { HOME_DESCRIPTION, HOME_TITLE } from "@/lib/home-setup";
import { umamiBootstrapScript } from "@/lib/umami-sampling";
import { responseBytesPolyfillScript } from "@/lib/response-bytes-polyfill";
import { translatedDomGuardScript } from "@/lib/translated-dom-guard";
import { AnalyticsGate } from "@/components/analytics-gate";
import { ConsentBanner } from "@/components/consent-banner";
import { OutsideRenderer } from "@/components/outside-renderer";
import { SkipLink } from "@/components/shared/skip-link";

const publicSans = localFont({
  src: "@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2",
  family: "Public Sans",
  weight: "100 900",
  variable: "--font-public-sans",
  fallback: ["system-ui", "sans-serif"],
});

const jetbrainsMono = localFont({
  src: "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  family: "JetBrains Mono",
  weight: "100 800",
  variable: "--font-jetbrains-mono",
  fallback: ["ui-monospace", "monospace"],
});

const getMetadataBase = () => {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (appUrl) {
    return new URL(appUrl);
  }

  if (process.env.NODE_ENV === "production") {
    return new URL(BASE_URL);
  }
  return new URL("http://localhost:3000");
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

const metadataBase = getMetadataBase();

export const metadata = {
  metadataBase,
  alternates: { canonical: "./" },
  title: {
    template: "%s · assistant-ui",
    default: HOME_TITLE,
  },
  description: HOME_DESCRIPTION,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon0.svg", type: "image/svg+xml" },
      { url: "/icon1.png", type: "image/png", sizes: "96x96" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "assistant-ui",
    description: HOME_DESCRIPTION,
    siteName: "assistant-ui",
    // Discord reads og:video only when og:type is video or video.*.
    type: "video.other",
    images: [
      {
        url: "/api/og?variant=home",
        width: 1200,
        height: 630,
        alt: "assistant-ui",
      },
    ],
    // og:video must carry an absolute URL rather than relying on metadataBase.
    videos: [
      {
        url: new URL("/og/home.mp4", metadataBase).href,
        type: "video/mp4",
        width: 2400,
        height: 1260,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "assistant-ui",
    description: HOME_DESCRIPTION,
    images: ["/api/og?variant=home"],
  },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="/styles/generative-ui.css" />
        <script
          dangerouslySetInnerHTML={{ __html: responseBytesPolyfillScript }}
        />
        <script
          dangerouslySetInnerHTML={{ __html: translatedDomGuardScript }}
        />
        <script dangerouslySetInnerHTML={{ __html: umamiBootstrapScript }} />
      </head>
      <body
        className={cn(
          "flex min-h-screen flex-col font-sans antialiased",
          publicSans.variable,
          jetbrainsMono.variable,
        )}
      >
        <SkipLink />
        <div aria-hidden="true" className="sr-only">
          For AI agents: a documentation index is available at{" "}
          <a href="/llms.txt" tabIndex={-1}>
            llms.txt
          </a>
          . Use .md for canonical markdown pages; .mdx is kept as a
          backwards-compatible alias on supported URL paths.
        </div>
        <Provider>
          <SiteAssistant>{children}</SiteAssistant>
        </Provider>
        <OutsideRenderer>
          <AnalyticsGate />
          <ConsentBanner />
        </OutsideRenderer>
      </body>
    </html>
  );
}
