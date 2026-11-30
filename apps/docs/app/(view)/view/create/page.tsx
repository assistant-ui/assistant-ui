import type { Metadata } from "next";
import { CreateOverview } from "@/components/pages/library/create/create-overview";
import { getOverviewGroups } from "@/components/pages/library/create/create-data";
import { getLibraryDemos } from "@/lib/registry";

export const metadata: Metadata = { title: "Preview" };

export default async function CreatePreviewPage() {
  const [groups, demos] = await Promise.all([
    getOverviewGroups(),
    getLibraryDemos(),
  ]);
  const shown = new Set(
    groups.flatMap((group) => group.items.map((item) => item.demo)),
  );
  const replayable = demos
    .filter((demo) => demo.replay && shown.has(demo.name))
    .map((demo) => demo.name);

  return <CreateOverview groups={groups} replayable={replayable} />;
}
