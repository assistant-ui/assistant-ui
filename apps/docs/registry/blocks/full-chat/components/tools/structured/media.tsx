"use client";

import type { ToolCallMessagePartProps } from "@assistant-ui/react";
import { useEffect, useMemo, useState } from "react";
import {
  JobProgress,
  type JobStage,
} from "@/components/assistant-ui/elements/job-progress";
import { AudioPlayer } from "@/components/assistant-ui/elements/media-player";
import { WebPreview } from "@/components/assistant-ui/elements/web-preview";
import type {
  ExportInput,
  ExportResult,
  PreviewInput,
  ToneInput,
} from "../../../lib/tools/structured";
import { list, num, Pending, str, type Streaming } from "./shared";

type Props<T, R = unknown> = ToolCallMessagePartProps<Streaming<T>, R>;

const RATE = 22050;

/** A mono 16-bit WAV of sine tones, as a data URL the player can load at once. */
function toneWav(
  frequencies: readonly number[],
  seconds: number,
  together: boolean,
) {
  const noteSamples = Math.round(seconds * RATE);
  const total = together ? noteSamples : noteSamples * frequencies.length;
  const bytes = new Uint8Array(44 + total * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) =>
    [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + total * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, total * 2, true);

  const envelope = (i: number) =>
    Math.min(1, i / (RATE * 0.02), (noteSamples - i) / (RATE * 0.25));
  for (let i = 0; i < total; i++) {
    const t = i / RATE;
    let sample = 0;
    if (together) {
      for (const f of frequencies) sample += Math.sin(2 * Math.PI * f * t);
      sample = (sample / frequencies.length) * envelope(i);
    } else {
      const note = Math.floor(i / noteSamples);
      const local = i - note * noteSamples;
      sample =
        Math.sin(2 * Math.PI * (frequencies[note] ?? 0) * (local / RATE)) *
        envelope(local);
    }
    view.setInt16(44 + i * 2, Math.round(sample * 0.5 * 32767), true);
  }

  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return {
    src: `data:audio/wav;base64,${btoa(binary)}`,
    durationMs: (total / RATE) * 1000,
  };
}

export function ToneTool({ args, status }: Props<ToneInput>) {
  const frequencies = list(args.frequencies)
    .flatMap((f) =>
      num(f) === undefined ? [] : [Math.min(4000, Math.max(20, f))],
    )
    .slice(0, 8);
  const seconds = Math.min(6, Math.max(0.5, num(args.seconds) ?? 2));
  const together = args.arrangement !== "in turn";
  const ready = status.type !== "running" || str(args.title) !== undefined;
  const key = `${frequencies.join(",")}|${seconds}|${together}`;
  const tone = useMemo(
    () =>
      ready && frequencies.length > 0
        ? toneWav(frequencies, seconds, together)
        : undefined,
    // `key` stands in for the arrays, which are rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, ready],
  );
  if (!tone) return <Pending label="Making the sound" />;
  return (
    <AudioPlayer
      src={tone.src}
      title={str(args.title)}
      durationMs={tone.durationMs}
    />
  );
}

const escapeAttribute = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/** Opens the page in a tab whose own markup only holds the same sandboxed frame. */
function openSandboxed(html: string, title: string) {
  const page = `<!doctype html><meta charset="utf-8"><title>${escapeAttribute(title)}</title><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe sandbox srcdoc="${escapeAttribute(html)}"></iframe>`;
  const url = URL.createObjectURL(new Blob([page], { type: "text/html" }));
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function PreviewTool({ args, status }: Props<PreviewInput>) {
  const [reloads, setReloads] = useState(0);
  const [loadedAt, setLoadedAt] = useState(-1);
  const html = str(args.html) ?? "";
  const title = str(args.title) ?? "preview.html";
  const ready =
    html.length > 0 &&
    (status.type !== "running" || /<\/html>\s*$/i.test(html));
  return (
    <WebPreview
      origin={title}
      loading={!ready || loadedAt !== reloads}
      onReload={() => setReloads((count) => count + 1)}
      {...(ready ? { onOpenExternal: () => openSandboxed(html, title) } : {})}
    >
      {ready ? (
        <iframe
          key={reloads}
          title={title}
          sandbox=""
          srcDoc={html}
          onLoad={() => setLoadedAt(reloads)}
          className="block h-96 w-full"
        />
      ) : null}
    </WebPreview>
  );
}

const EXPORT_STAGES: readonly JobStage[] = [
  {
    name: "Collect",
    weight: 3,
    description: "Reading every table in the workspace",
  },
  { name: "Convert", weight: 4, description: "Writing one file per table" },
  { name: "Compress", weight: 2, description: "Zipping the files together" },
  { name: "Upload", weight: 1, description: "Making the download link" },
];

const TOTAL_WEIGHT = EXPORT_STAGES.reduce(
  (sum, stage) => sum + stage.weight,
  0,
);

function stageAt(fraction: number) {
  let left = fraction * TOTAL_WEIGHT;
  for (const [index, stage] of EXPORT_STAGES.entries()) {
    if (left < stage.weight) return { index, progress: left / stage.weight };
    left -= stage.weight;
  }
  return { index: EXPORT_STAGES.length, progress: 0 };
}

export function ExportTool({
  args,
  result,
  isError,
  status,
}: Props<ExportInput, ExportResult>) {
  const [elapsed, setElapsed] = useState(0);
  const running = result === undefined && status.type === "running";
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setElapsed((ms) => ms + 200), 200);
    return () => clearInterval(timer);
  }, [running]);

  const estimateMs = (num(args.estimatedSeconds) ?? 20) * 1000;
  const title = `Export ${str(args.workspace) ?? "workspace"} to ${(args.format ?? "csv").toUpperCase()}`;
  const outcome =
    result && !isError
      ? { status: result.status, summary: result.summary }
      : isError
        ? {
            status: "failed" as const,
            summary: typeof result === "string" ? result : undefined,
          }
        : status.type === "incomplete"
          ? { status: "cancelled" as const }
          : undefined;
  const { index, progress } = outcome
    ? { index: EXPORT_STAGES.length, progress: 0 }
    : stageAt(Math.min(0.95, elapsed / estimateMs));
  const left = Math.max(1, Math.ceil((estimateMs - elapsed) / 1000));

  return (
    <JobProgress
      title={title}
      stages={EXPORT_STAGES}
      stageIndex={index}
      stageProgress={progress}
      eta={`${left}s left`}
      outcome={outcome}
      elapsedMs={result?.elapsedMs ?? (outcome ? elapsed : undefined)}
    />
  );
}
