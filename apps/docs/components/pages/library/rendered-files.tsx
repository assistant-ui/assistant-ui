"use client";

import { type ReactNode, useState } from "react";
import Link from "next/link";
import { ArrowLeftIcon, FolderDownIcon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { InstallMenu } from "@/components/pages/library/install-menu";
import {
  capsule,
  ChoiceMenu,
  ChoiceTabs,
  control,
  type PreviewItem,
  SaveButton,
} from "@/components/pages/library/preview-stage";
import { cn } from "@/lib/utils";

/** A folder with more files than this lists them in a menu, which keeps the bar to one row. */
const MAX_FILE_TABS = 5;

/** The files as tabs: the item's own files first, then each folder's under its name. */
function fileRows(targets: readonly string[]) {
  const root = targets[0]?.split("/")[0];
  const shared =
    root !== undefined &&
    targets.every((target) => target.startsWith(`${root}/`));
  const rows = new Map<string, { key: string; label: string }[]>();
  for (const target of targets) {
    const parts = (shared ? target.slice(`${root}/`.length) : target).split(
      "/",
    );
    const label = parts.pop() ?? target;
    const folder = parts.join("/");
    rows.set(folder, [...(rows.get(folder) ?? []), { key: target, label }]);
  }
  return [...rows].map(([folder, options]) => ({ folder, options }));
}

/** An item's files drawn as pages in one frame, with a bar along its bottom edge that picks the file. */
export function RenderedFiles({
  rendered,
  activeFile,
  onActiveFile,
  className,
}: {
  /** Each file drawn as a page, by its target, in the order the bar lists them. */
  rendered: Record<string, ReactNode>;
  activeFile: string | null;
  onActiveFile: (file: string) => void;
  className?: string;
}) {
  const targets = Object.keys(rendered);

  return (
    <div
      className={cn(
        "border-foreground/10 bg-background flex flex-col overflow-hidden rounded-[var(--lib-frame,12px)] border",
        className,
      )}
    >
      <div
        key={activeFile}
        className="min-h-0 min-w-0 flex-1 overflow-y-auto p-6 md:p-8"
      >
        {activeFile ? rendered[activeFile] : null}
      </div>
      {targets.length > 1 && (
        <div className="border-foreground/10 flex min-h-10 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-t px-1.5 py-1.5">
          {fileRows(targets).map((row) => {
            const label =
              row.folder === ""
                ? "Files"
                : row.folder.charAt(0).toUpperCase() + row.folder.slice(1);
            return row.options.length > MAX_FILE_TABS ? (
              <ChoiceMenu
                key={row.folder}
                label={label}
                placeholder={label}
                value={activeFile ?? ""}
                options={row.options}
                onChange={onActiveFile}
              />
            ) : (
              <ChoiceTabs
                key={row.folder}
                label={label}
                hideLabel={row.folder === ""}
                value={activeFile ?? ""}
                options={row.options}
                onChange={onActiveFile}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The rendered files filling the window, with the way back and the item's actions in a corner. */
export function FullRenderedFiles({
  item,
  rendered,
  zip,
}: {
  item: PreviewItem;
  rendered: Record<string, ReactNode>;
  /** Where the files download as a zip. */
  zip: string;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const activeFile = chosen ?? Object.keys(rendered)[0] ?? null;

  return (
    <div className="relative h-full p-3">
      <RenderedFiles
        rendered={rendered}
        activeFile={activeFile}
        onActiveFile={setChosen}
        className="h-full"
      />
      <div className={cn(capsule, "absolute end-6 top-6 z-20")}>
        <TooltipIconButton
          tooltip="Back to the Library"
          side="bottom"
          nativeButton={false}
          render={<Link href={item.href} />}
          className={control}
        >
          <ArrowLeftIcon />
        </TooltipIconButton>
        <div
          aria-hidden
          className="bg-foreground/10 mx-0.5 h-4 w-px shrink-0"
        />
        <TooltipIconButton
          tooltip="Download zip"
          side="bottom"
          nativeButton={false}
          render={<a href={zip} download />}
          className={control}
        >
          <FolderDownIcon />
        </TooltipIconButton>
        <InstallMenu item={item} />
        <SaveButton item={item} side="bottom" />
      </div>
    </div>
  );
}
