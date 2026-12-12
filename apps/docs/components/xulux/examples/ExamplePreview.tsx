import { MAIN_CONTENT_PROPS } from "@/components/shared/skip-link";
import Image from "@farm.js/core/image";
import { ExamplePreview as LivePreview } from "@/components/pages/examples/example-preview";

type PreviewData = {
  slug: string;
  title: string;
  description?: string | undefined;
  screenshotUrl: string;
  hasComponentPreview: boolean;
};

export function ExamplePreview({ preview }: { preview: PreviewData }) {
  return (
    <main
      {...MAIN_CONTENT_PROPS}
      className="bg-background text-foreground h-screen w-screen overflow-hidden"
    >
      {renderPreview(preview)}
    </main>
  );
}

function renderPreview(preview: PreviewData) {
  if (preview.hasComponentPreview) return <LivePreview slug={preview.slug} />;
  return <ScreenshotPreview preview={preview} />;
}

function ScreenshotPreview({ preview }: { preview: PreviewData }) {
  return (
    <div className="bg-muted/30 flex h-full w-full flex-col">
      <div className="bg-background flex h-10 shrink-0 items-center justify-between border-b px-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{preview.title}</p>
          <p className="text-muted-foreground truncate text-[11px]">
            Screenshot preview
          </p>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        <div className="bg-background relative aspect-video w-full max-w-5xl overflow-hidden rounded-lg border shadow-sm">
          <Image
            src={preview.screenshotUrl}
            alt={preview.title}
            fill
            sizes="100vw"
            className="object-cover"
            preload
          />
        </div>
      </div>
    </div>
  );
}
