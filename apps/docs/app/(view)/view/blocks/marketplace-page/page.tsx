import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/marketplace-page/app/marketplace/page";

export { metadata } from "@/registry/blocks/marketplace-page/app/marketplace/page";

export default function MarketplacePreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
