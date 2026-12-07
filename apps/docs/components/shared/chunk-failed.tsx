"use client";

/** What a pane shows when its lazily loaded chunk fails to load. */
export function ChunkFailed({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 px-4 text-sm"
    >
      {label} could not load.
      <button
        type="button"
        className="text-foreground underline underline-offset-4"
        onClick={() => window.location.reload()}
      >
        Reload page
      </button>
    </div>
  );
}
