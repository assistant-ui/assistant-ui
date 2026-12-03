import type { ReactNode } from "react";
import { LibraryHeader } from "@/components/pages/library/library-header";
import { FooterBar } from "@/components/shared/footer";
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
      <footer className="pt-12 pb-4">
        <FooterBar className="mx-auto w-full max-w-7xl px-4" />
      </footer>
    </div>
  );
}
