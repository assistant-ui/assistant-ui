import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/welcome-page/app/welcome/page";

export { metadata } from "@/registry/blocks/welcome-page/app/welcome/page";

export default function WelcomePreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
