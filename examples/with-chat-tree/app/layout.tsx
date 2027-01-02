import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chat tree",
  description:
    "A chat drawn straight from a unist tree the server streams over statepatch",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          // The dark class before the first paint: the system's setting, or ?theme=dark.
          dangerouslySetInnerHTML={{
            __html: `const theme = new URLSearchParams(location.search).get("theme"); document.documentElement.classList.toggle("dark", theme === "dark" || (theme === null && matchMedia("(prefers-color-scheme: dark)").matches))`,
          }}
        />
      </head>
      <body className="h-dvh">{children}</body>
    </html>
  );
}
