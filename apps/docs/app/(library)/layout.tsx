import type { ReactNode } from "react";
import { Link } from "@farm.js/core/client";
import { LibraryHeader } from "@/components/pages/library/library-header";
import { LegalLinks } from "@/components/shared/legal-links";
import { getSetupSteps, LIBRARY_SECTIONS } from "@/lib/registry";

export default async function LibraryLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <LibraryHeader
        sections={LIBRARY_SECTIONS}
        setup={await getSetupSteps()}
      />
      <div className="flex-1">{children}</div>
      <footer className="py-8">
        <div className="text-muted-foreground mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>
            By{" "}
            <Link href="/" className="hover:text-foreground transition-colors">
              assistant-ui
            </Link>
          </p>
          <LegalLinks />
        </div>
      </footer>
    </div>
  );
}
