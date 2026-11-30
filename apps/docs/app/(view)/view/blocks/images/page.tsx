import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import ImagesBlock from "@/registry/blocks/images/app/images/page";

export { metadata } from "@/registry/blocks/images/app/images/page";

/** The images block in the Library's frame: full height, following the theme the block viewer sets. */
export default function ImagesPreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <ImagesBlock />
    </div>
  );
}
