import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/prompts-page/app/prompts/page";

export { metadata } from "@/registry/blocks/prompts-page/app/prompts/page";

export default function PromptsPagePreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
