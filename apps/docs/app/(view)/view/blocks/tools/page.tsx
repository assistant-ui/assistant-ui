import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import ToolsBlock from "@/registry/blocks/tools/app/tools/page";

export { metadata } from "@/registry/blocks/tools/app/tools/page";

/** The tools block in the Library's frame: full height, following the theme the block viewer sets. */
export default function ToolsPreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <ToolsBlock />
    </div>
  );
}
