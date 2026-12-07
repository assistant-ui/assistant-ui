import type { LayoutProps } from "@farm.js/core";
import { notFound } from "@farm.js/core/navigation";
import { Footer } from "@/components/shared/footer";
import { OssHeader } from "@/components/shared/oss-header";
import { UI_LIBS, getUiLib } from "@/lib/ui-libs";

// A UI library's gallery is reached from /oss, so it keeps that page's chrome
// rather than the site nav, which lists only /elements.
export default async function UiLibLayout({
  children,
  params,
}: LayoutProps<"/ui/[lib]">) {
  const lib = getUiLib(params.lib);
  if (!lib) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <OssHeader trail={[{ label: lib.title, href: `/ui/${lib.id}` }]} />
      {children}
      <Footer />
    </div>
  );
}

export function generateStaticParams() {
  return UI_LIBS.map((lib) => ({ lib: lib.id }));
}
