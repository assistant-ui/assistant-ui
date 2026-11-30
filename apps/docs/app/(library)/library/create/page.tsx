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
  "Build a theme for your chat, preview it on every component and block, then copy the command that installs it.";

export const metadata: Metadata = {
  title,
  description,
  ...createOgMetadata(title, description),
};

export default async function LibraryCreatePage() {
  const { templates, groups } = await getCreateOptions();

  return (
    <PageFrame className="py-3 lg:h-[calc(100svh-3rem)]">
      <h1 className="sr-only">{title}</h1>
      <Suspense fallback={<CreateWorkbenchFallback />}>
        <CreateWorkbench templates={templates} groups={groups} />
      </Suspense>
    </PageFrame>
  );
}
