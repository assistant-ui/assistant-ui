import type { ReactNode } from "react";
import { localFont } from "@farm.js/core/font";
import { cn } from "@/lib/utils";
import "./block.css";

const geist = localFont({
  src: "geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  family: "Geist Sans",
  weight: "100 900",
  variable: "--font-sans",
  // Only these demos use it: a preload would spend the site's two-font budget on every page.
  preload: false,
});

const geistMono = localFont({
  src: "geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  family: "Geist Mono",
  weight: "100 900",
  variable: "--font-mono",
  // Only these demos use it: a preload would spend the site's two-font budget on every page.
  preload: false,
});

const pageFonts = `:root:has(.images-block), body:has(.images-block) {
  --font-sans: ${geist.style.fontFamily}, ui-sans-serif, system-ui, sans-serif;
  --font-mono: ${geistMono.style.fontFamily}, ui-monospace, SFMono-Regular, Menlo, monospace;
}`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        "images-block font-sans antialiased",
        geist.variable,
        geistMono.variable,
      )}
    >
      <style>{pageFonts}</style>
      {children}
    </div>
  );
}
