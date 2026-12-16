import { Link } from "@farm.js/core/client";
import { ArrowLeftIcon } from "lucide-react";
import { ScrollReset } from "@/components/pages/elements/scroll-reset";
import { PageFrame } from "@/components/shared/page-frame";

/** A catalog's detail pages: its sidebar beside the page, with a way back to the index on small screens. */
export function CatalogDetailLayout({
  sidebar,
  backHref,
  backLabel,
  children,
}: {
  sidebar: React.ReactNode;
  backHref: string;
  backLabel: string;
  children: React.ReactNode;
}) {
  return (
    <PageFrame pad="sub">
      <ScrollReset />
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        {sidebar}
        <article className="min-w-0">
          <Link
            href={backHref}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-[13px] transition-colors lg:hidden"
          >
            <ArrowLeftIcon className="size-3.5" />
            {backLabel}
          </Link>
          {children}
        </article>
      </div>
    </PageFrame>
  );
}
