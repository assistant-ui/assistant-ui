"use client";

import { ArrowUpRightIcon } from "lucide-react";
import { useId, useState } from "react";
import {
  canPreload,
  hostOf,
  safeBackgroundImage,
  safeHref,
} from "@/components/assistant-ui/utils/href";
import {
  field,
  fieldInteractive,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const DOT_SVG = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#dcdad3"/><circle cx="4" cy="4" r="2" fill="#6f6d66"/></svg>',
)}`;

const PRESETS = [
  { label: "https", url: "https://www.example.com/pricing" },
  { label: "Relative", url: "/icon.svg" },
  { label: "mailto", url: "mailto:team@example.com" },
  { label: "javascript", url: "javascript:alert(document.cookie)" },
  { label: "data image", url: DOT_SVG },
  { label: "Other host", url: "//tracker.example.net/pixel.gif" },
];

const ORIGINS = [
  { label: "No origins", value: [] as string[] },
  { label: "www.example.com", value: ["https://www.example.com"] },
  { label: "Every origin", value: ["*"] },
];

const BACKGROUNDS = [
  { label: "url()", build: (url: string) => `url("${url}")` },
  {
    label: "Gradient and url()",
    build: (url: string) =>
      `linear-gradient(transparent, transparent), url("${url}")`,
  },
  { label: "image-set()", build: (url: string) => `image-set("${url}" 1x)` },
];

function Chips<T>({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: readonly { label: string; value: T }[];
  selected: (value: T) => boolean;
  onSelect: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          aria-pressed={selected(option.value)}
          onClick={() => onSelect(option.value)}
          className={cn(
            "focus-visible:ring-foreground/20 rounded-lg px-2 py-1 text-xs outline-none focus-visible:ring-1",
            selected(option.value)
              ? "bg-foreground text-background"
              : cn(fieldInteractive, "text-muted-foreground"),
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Out({ call, value }: { call: string; value: string }) {
  return (
    <>
      <dt className={cn(mono, "text-muted-foreground")}>{call}</dt>
      <dd className={cn(mono, "min-w-0 truncate text-end")}>{value}</dd>
    </>
  );
}

const show = (value: string | boolean | undefined) =>
  value === undefined
    ? "undefined"
    : typeof value === "boolean"
      ? String(value)
      : `"${value}"`;

export function ElementsHrefDemo() {
  const inputId = useId();
  const [url, setUrl] = useState(PRESETS[0]!.url);
  const [origins, setOrigins] = useState<string[]>([]);
  const [background, setBackground] = useState(0);

  const href = safeHref(url);
  const host = hostOf(url);
  const preload = canPreload(url, origins);
  const backgroundValue = BACKGROUNDS[background]!.build(url);
  const backgroundImage = safeBackgroundImage(backgroundValue, origins);

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-muted-foreground text-xs">
          URL from a model
        </label>
        <input
          id={inputId}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          spellCheck={false}
          className={cn(
            field,
            mono,
            "focus-visible:ring-foreground/20 w-full rounded-lg px-3 py-2 text-[12px] outline-none focus-visible:ring-1",
          )}
        />
        <Chips
          label="Example URLs"
          options={PRESETS.map((preset) => ({
            label: preset.label,
            value: preset.url,
          }))}
          selected={(value) => value === url}
          onSelect={setUrl}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className={cn(paper, "flex flex-col gap-2 rounded-[20px] p-4")}>
          <span className="text-muted-foreground text-xs">As a link</span>
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              className="focus-visible:ring-foreground/20 flex min-w-0 items-center gap-1 rounded text-[13.5px] font-medium underline-offset-2 outline-none hover:underline focus-visible:ring-1"
            >
              <span className="truncate">{host ?? href}</span>
              <ArrowUpRightIcon aria-hidden className="size-3.5 shrink-0" />
            </a>
          ) : (
            <span className="text-muted-foreground text-[13.5px]">
              Shown as text, no link
            </span>
          )}
        </div>
        <div
          className={cn(paper, "flex items-center gap-3 rounded-[20px] p-4")}
        >
          <span
            aria-hidden
            style={backgroundImage ? { backgroundImage } : undefined}
            className={cn(
              field,
              "size-10 shrink-0 rounded-xl bg-cover bg-center",
            )}
          />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-muted-foreground text-xs">
              As a background
            </span>
            <span className="text-[13px]">
              {backgroundImage ? "Loads on render" : "Waits for the user"}
            </span>
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Chips
          label="Origins allowed to preload"
          options={ORIGINS}
          selected={(value) => value.join() === origins.join()}
          onSelect={setOrigins}
        />
        <Chips
          label="Background value"
          options={BACKGROUNDS.map((entry, index) => ({
            label: entry.label,
            value: index,
          }))}
          selected={(value) => value === background}
          onSelect={setBackground}
        />
      </div>

      <dl
        className={cn(
          field,
          "grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-xl p-3",
        )}
      >
        <Out call="safeHref(url)" value={show(href)} />
        <Out call="hostOf(url)" value={show(host)} />
        <Out call="canPreload(url, origins)" value={show(preload)} />
        <Out
          call="safeBackgroundImage(value, origins)"
          value={
            backgroundImage === undefined ? "undefined" : "value, unchanged"
          }
        />
        <Out call="origins" value={JSON.stringify(origins)} />
      </dl>
    </div>
  );
}
