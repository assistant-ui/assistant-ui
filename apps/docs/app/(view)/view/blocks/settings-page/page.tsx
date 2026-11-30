import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/settings-page/app/settings/page";

export { metadata } from "@/registry/blocks/settings-page/app/settings/page";

export default function SettingsPreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
