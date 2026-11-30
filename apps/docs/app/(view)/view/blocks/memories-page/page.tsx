import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/memories-page/app/memories/page";

export { metadata } from "@/registry/blocks/memories-page/app/memories/page";

export default function MemoriesPagePreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
