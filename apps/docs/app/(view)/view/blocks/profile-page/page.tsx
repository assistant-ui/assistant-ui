import { BlockThemeListener } from "@/components/pages/blocks/block-theme-listener";
import Page from "@/registry/blocks/profile-page/app/profile/page";

export { metadata } from "@/registry/blocks/profile-page/app/profile/page";

export default function ProfilePreview() {
  return (
    <div data-block-preview className="h-full overflow-hidden">
      <BlockThemeListener />
      <Page />
    </div>
  );
}
