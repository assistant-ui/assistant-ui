import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import FullChat from "@/registry/blocks/full-chat/app/full-chat/page";

export { metadata } from "@/registry/blocks/full-chat/app/full-chat/page";

/** The full chat block in the Library's frame: full height, following the theme the block viewer sets. */
export default function FullChatPreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <FullChat />
    </div>
  );
}
