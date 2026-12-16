import type { Metadata } from "@farm.js/core";
import type { ReactNode } from "react";
import { MAIN_CONTENT_PROPS } from "@/components/shared/skip-link";
import { SampleScope } from "@/components/pages/docs/samples/sample-scope";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function ViewLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background h-dvh overflow-auto">
      {/* The docs stylesheet sets `overflow-y: scroll` on html, which leaves a scrollbar strip inside a frame. */}
      <style>{`html { overflow: hidden; }`}</style>
      <main {...MAIN_CONTENT_PROPS} className="h-full">
        <SampleScope>{children}</SampleScope>
      </main>
    </div>
  );
}
