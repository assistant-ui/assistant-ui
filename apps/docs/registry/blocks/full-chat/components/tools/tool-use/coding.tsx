"use client";

import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import {
  FileTextIcon,
  FolderIcon,
  SearchIcon,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import {
  CheckpointHistory,
  type Checkpoint,
} from "@/components/assistant-ui/elements/checkpoint-history";
import {
  CodeDiff,
  type DiffLine,
} from "@/components/assistant-ui/elements/code-diff";
import {
  FileTree,
  type FileTreeNode,
} from "@/components/assistant-ui/elements/file-tree";
import { TerminalBlock } from "@/components/assistant-ui/elements/terminal-block";
import {
  ToolTimeline,
  type TimelineStep,
} from "@/components/assistant-ui/elements/tool-timeline";
import { FailedTool, isRunning, Loader, useIsLive, useSend } from "./shared";

type StepKind = "search" | "read" | "list";

const STEP: Record<StepKind, { verb: string; icon: LucideIcon }> = {
  search: { verb: "Searched", icon: SearchIcon },
  read: { verb: "Read", icon: FileTextIcon },
  list: { verb: "Listed", icon: FolderIcon },
};

export const ExploreCode: ToolCallMessagePartComponent<
  { goal?: string },
  { steps?: { kind: StepKind; target: string }[] }
> = ({ args, result, isError, status }) => {
  const [open, setOpen] = useState(false);
  if (isError)
    return (
      <FailedTool
        name="explore_code"
        target={args.goal ?? ""}
        result={result}
      />
    );
  const steps: TimelineStep[] = (result?.steps ?? []).map((step, index) => ({
    id: String(index),
    verb: STEP[step.kind].verb,
    chip: step.target,
    icon: STEP[step.kind].icon,
  }));
  const reads = steps.filter((step) => step.verb === "Read").length;
  const searches = steps.length - reads;
  return (
    <ToolTimeline
      steps={steps}
      visibleSteps={steps.length}
      streaming={isRunning(status) || !result}
      open={open}
      onOpenChange={setOpen}
      activeLabel={args.goal ? `${args.goal}…` : "Exploring the code…"}
      restingLabel={`Read ${reads} file${reads === 1 ? "" : "s"}, ${searches} search${searches === 1 ? "" : "es"}`}
      stats={[]}
    />
  );
};

export const RunCommand: ToolCallMessagePartComponent<
  { command?: string; cwd?: string },
  {
    stdout?: string[];
    stderr?: string[];
    exitCode?: number;
    durationMs?: number;
  }
> = ({ args, result, isError }) => {
  if (isError)
    return (
      <FailedTool
        name="run_command"
        target={args.command ?? ""}
        result={result}
      />
    );
  const lines = result?.stdout ?? [];
  const stderr = result?.stderr ?? [];
  return (
    <TerminalBlock
      command={args.command ?? ""}
      cwd={args.cwd}
      lines={lines}
      stderr={stderr}
      visibleCount={lines.length + stderr.length}
      done={result !== undefined}
      exitCode={result?.exitCode}
      durationMs={result?.durationMs}
      maxCollapsedLines={12}
    />
  );
};

export const ShowDiff: ToolCallMessagePartComponent<{
  filename?: string;
  lines?: Partial<DiffLine>[];
}> = ({ args }) => {
  const lines = (args.lines ?? []).flatMap((line): DiffLine[] =>
    line.kind && line.text !== undefined
      ? [{ kind: line.kind, text: line.text }]
      : [],
  );
  if (!args.filename) return <Loader label="Writing the change" />;
  return (
    <CodeDiff
      filename={args.filename}
      additions={lines.filter((line) => line.kind === "added").length}
      deletions={lines.filter((line) => line.kind === "removed").length}
      lines={lines}
      cycle={0}
    />
  );
};

function treeOf(
  files: readonly { path: string; additions?: number; deletions?: number }[],
) {
  const nodes: FileTreeNode[] = [];
  const folders = new Set<string>();
  for (const file of [...files].sort((a, b) => a.path.localeCompare(b.path))) {
    const parts = file.path.split("/");
    parts.slice(0, -1).forEach((name, depth) => {
      const path = parts.slice(0, depth + 1).join("/");
      if (folders.has(path)) return;
      folders.add(path);
      nodes.push({ path, name, depth, kind: "folder" });
    });
    nodes.push({
      path: file.path,
      name: parts.at(-1) ?? file.path,
      depth: parts.length - 1,
      kind: "file",
      ...(file.additions !== undefined ? { additions: file.additions } : {}),
      ...(file.deletions !== undefined ? { deletions: file.deletions } : {}),
    });
  }
  return nodes;
}

export const ListChangedFiles: ToolCallMessagePartComponent<
  { base?: string },
  { files?: { path: string; additions?: number; deletions?: number }[] }
> = ({ args, result, isError }) => {
  if (isError)
    return (
      <FailedTool
        name="list_changed_files"
        target={args.base ?? ""}
        result={result}
      />
    );
  if (!result) return <Loader label="Collecting the changes" />;
  const files = result.files ?? [];
  const nodes = treeOf(files);
  return (
    <FileTree
      nodes={nodes}
      visibleCount={nodes.length}
      totalAdditions={files.reduce(
        (sum, file) => sum + (file.additions ?? 0),
        0,
      )}
      totalDeletions={files.reduce(
        (sum, file) => sum + (file.deletions ?? 0),
        0,
      )}
    />
  );
};

export const ListCheckpoints: ToolCallMessagePartComponent<
  Record<string, never>,
  { checkpoints?: Checkpoint[]; currentId?: string }
> = ({ result, isError }) => {
  const live = useIsLive();
  const send = useSend();
  if (isError)
    return <FailedTool name="list_checkpoints" target="" result={result} />;
  if (!result) return <Loader label="Saving a checkpoint" />;
  const checkpoints = result.checkpoints ?? [];
  return (
    <CheckpointHistory
      checkpoints={checkpoints}
      currentId={result.currentId ?? checkpoints.at(-1)?.id ?? ""}
      {...(live
        ? {
            onRestore: (id: string) => {
              const label =
                checkpoints.find((checkpoint) => checkpoint.id === id)?.label ??
                id;
              send(`Restore the “${label}” checkpoint`);
            },
          }
        : {})}
    />
  );
};
