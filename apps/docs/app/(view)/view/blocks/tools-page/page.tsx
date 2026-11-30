import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/tools-page/app/tools-page/page";

export { metadata } from "@/registry/blocks/tools-page/app/tools-page/page";

export default function ToolsPagePreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
