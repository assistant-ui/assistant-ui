import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/commands-page/app/commands/page";

export { metadata } from "@/registry/blocks/commands-page/app/commands/page";

export default function CommandsPagePreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
