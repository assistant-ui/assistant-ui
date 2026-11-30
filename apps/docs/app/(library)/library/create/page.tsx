import type { Metadata } from "next";
import { Suspense } from "react";
import { getCreateOptions } from "@/components/pages/library/create/create-data";
import {
  CreateWorkbench,
  CreateWorkbenchFallback,
} from "@/components/pages/library/create/create-workbench";
import { PageFrame } from "@/components/shared/page-frame";
import { createOgMetadata } from "@/lib/og";

const title = "Create";
const description =
  "Pick a template, a look, features and components, then copy the command that builds your chat.";

export const metadata: Metadata = {
  title,
  description,
  ...createOgMetadata(title, description),
};

export default async function LibraryCreatePage() {
  const { templates, components } = await getCreateOptions();

  return (
    <PageFrame className="pt-6 pb-24 md:pt-8">
      <header className="mb-6">
        <h1 className="font-display tracking-section text-2xl font-[550]">
          {title}
        </h1>
        <p className="text-muted-foreground mt-1 text-[14px] leading-relaxed text-pretty">
          {description}
        </p>
      </header>
      <Suspense fallback={<CreateWorkbenchFallback />}>
        <CreateWorkbench templates={templates} components={components} />
      </Suspense>
    </PageFrame>
  );
}
