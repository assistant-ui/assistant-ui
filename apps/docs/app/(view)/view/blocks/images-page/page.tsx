import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/images-page/app/images-page/page";

export { metadata } from "@/registry/blocks/images-page/app/images-page/page";

export default function ImagesPagePreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
