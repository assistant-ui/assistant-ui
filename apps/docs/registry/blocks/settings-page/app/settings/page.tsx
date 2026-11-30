import type { Metadata } from "next";
import { GeneralSettings } from "../../components/settings/general-settings";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <div className="bg-background text-foreground flex h-dvh flex-col">
      <div aria-hidden className="h-12 shrink-0" />
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4">
        <div className="mx-auto flex w-full max-w-2xl flex-col pt-4 pb-16">
          <GeneralSettings />
        </div>
      </main>
    </div>
  );
}
