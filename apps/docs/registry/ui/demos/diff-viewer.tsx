"use client";

import { useState } from "react";
import { DiffViewer } from "@/registry/ui/base/diff-viewer";
import { cn } from "@/lib/utils";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";
const caption = "text-muted-foreground font-mono text-[11px] tracking-tight";

const SAMPLE_PATCH = `--- a/example.ts
+++ b/example.ts
@@ -1,5 +1,7 @@
-function greet(name) {
-  console.log("Hello, " + name);
+function greet(name: string): void {
+  console.log(\`Hello, \${name}!\`);
 }

-greet("World");
+// Call the function
+greet("World");
+greet("TypeScript");`;

const SMALL_PATCH = `--- a/example.ts
+++ b/example.ts
@@ -1 +1 @@
-let x = 1;
+const x = 1;`;

export function DiffViewerDemo() {
  return (
    <div className={frame}>
      <div className="w-full max-w-2xl">
        <DiffViewer patch={SAMPLE_PATCH} />
      </div>
    </div>
  );
}

export function DiffViewerSplitDemo() {
  return (
    <div className={frame}>
      <div className="w-full max-w-2xl">
        <DiffViewer patch={SAMPLE_PATCH} viewMode="split" />
      </div>
    </div>
  );
}

export function DiffViewerViewModesDemo() {
  const [viewMode, setViewMode] = useState<"unified" | "split">("unified");

  return (
    <div className={frame}>
      <div className="flex w-full max-w-2xl flex-col items-center gap-4">
        <div
          role="group"
          aria-label="View mode"
          className="bg-foreground/[0.04] dark:bg-foreground/[0.06] flex gap-0.5 rounded-full p-0.5"
        >
          {(["unified", "split"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={viewMode === mode}
              onClick={() => setViewMode(mode)}
              className={cn(
                "focus-visible:ring-foreground/20 h-6 rounded-full px-2.5 text-xs capitalize transition-[background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-1 motion-reduce:transition-none",
                viewMode === mode
                  ? "bg-background text-foreground dark:bg-foreground/[0.1] shadow-sm"
                  : "text-muted-foreground hover:text-foreground/90",
              )}
            >
              {mode}
            </button>
          ))}
        </div>
        <div className="w-full">
          <DiffViewer patch={SAMPLE_PATCH} viewMode={viewMode} />
        </div>
      </div>
    </div>
  );
}

export function DiffViewerVariantsDemo() {
  return (
    <div className={frame}>
      <div className="grid w-full max-w-2xl gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-2">
          <span className={caption}>default</span>
          <DiffViewer
            patch={SMALL_PATCH}
            variant="default"
            showLineNumbers={false}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className={caption}>ghost</span>
          <DiffViewer
            patch={SMALL_PATCH}
            variant="ghost"
            showLineNumbers={false}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className={caption}>muted</span>
          <DiffViewer
            patch={SMALL_PATCH}
            variant="muted"
            showLineNumbers={false}
          />
        </div>
      </div>
    </div>
  );
}

export function DiffViewerSizesDemo() {
  return (
    <div className={frame}>
      <div className="flex w-full max-w-2xl flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className={caption}>sm</span>
          <DiffViewer patch={SMALL_PATCH} size="sm" showLineNumbers={false} />
        </div>
        <div className="flex flex-col gap-2">
          <span className={caption}>default</span>
          <DiffViewer
            patch={SMALL_PATCH}
            size="default"
            showLineNumbers={false}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className={caption}>lg</span>
          <DiffViewer patch={SMALL_PATCH} size="lg" showLineNumbers={false} />
        </div>
      </div>
    </div>
  );
}
