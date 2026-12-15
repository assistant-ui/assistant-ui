import type { ReactNode } from "react";
import { LibraryHeader } from "@/components/pages/library/library-header";
import { FooterBar } from "@/components/shared/footer";
import { getSetupSteps, LIBRARY_TABS } from "@/lib/registry";

export default function LibraryLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <div className="flex-1">{children}</div>
      <footer className="pt-12 pb-4">
        <FooterBar className="mx-auto w-full max-w-7xl px-4" />
      </footer>
    </div>
  );
}

// Farm leaves an async layout static under the root layout, which hydrates the
// whole route, so the data the header needs loads in a child.
async function Header() {
  return (
    <LibraryHeader sections={LIBRARY_TABS} setup={await getSetupSteps()} />
  );
}
