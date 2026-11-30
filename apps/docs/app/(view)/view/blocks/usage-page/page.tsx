import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/usage-page/app/usage/page";

export { metadata } from "@/registry/blocks/usage-page/app/usage/page";

export default function UsagePreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
