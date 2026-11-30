import type { Metadata } from "next";
import { ImagesPage } from "../../components/images-page/images-page";
import data from "./data.json";

export const metadata: Metadata = { title: "Images" };

export default function Page() {
  return (
    <div className="bg-background text-foreground flex h-dvh flex-col">
      <div aria-hidden className="h-12 shrink-0" />
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4">
        <div className="mx-auto flex w-full max-w-3xl flex-col pt-4 pb-16">
          <ImagesPage images={data.images} />
        </div>
      </main>
    </div>
  );
}
