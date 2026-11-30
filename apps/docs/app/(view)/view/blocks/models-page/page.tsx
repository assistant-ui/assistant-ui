import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/models-page/app/models/page";

export { metadata } from "@/registry/blocks/models-page/app/models/page";

export default function ModelsPreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
