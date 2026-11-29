"use client";

import { CheckIcon, CopyIcon, SearchIcon } from "lucide-react";
import { useDeferredValue, useEffect, useState, type ReactNode } from "react";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRow,
} from "@/components/assistant-ui/elements/data-table";
import { field, mono } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useIsMobile } from "@/hooks/use-mobile";
import { loadSent } from "../../lib/activity";
import manifest from "../../lib/dev-manifest.json";
import { savedCounts } from "../../lib/saved-chats";
import { loadSettings } from "../../lib/settings";
import { FAMILIES } from "../../lib/tools";
import { cn } from "@/lib/utils";
import { Select } from "./select";
import { quietButton } from "./ui";

const WHERE_TONES = {
  app: "success",
  elements: "neutral",
  unused: "warning",
} as const;

/** Columns whose values run long; a phone's cards drop them. */
const WIDE = new Set(["install", "key", "file"]);

/** Element files the app uses: the ones it imports, then the ones those import, and so on. */
const USED_FILES = (() => {
  const used = new Set(
    manifest.elements
      .filter((entry) => entry.usedByApp.length > 0)
      .map((entry) => entry.file),
  );
  for (let grew = true; grew;) {
    grew = false;
    for (const entry of manifest.elements) {
      if (
        !used.has(entry.file) &&
        entry.usedByElements.some((file) => used.has(file))
      ) {
        used.add(entry.file);
        grew = true;
      }
    }
  }
  return used;
})();

const where = (entry: { file: string; usedByApp: string[] }) =>
  entry.usedByApp.length > 0
    ? "app"
    : USED_FILES.has(entry.file)
      ? "elements"
      : "unused";

/** Elements the registry publishes under their own name rather than `elements-<name>`. */
const UNPREFIXED = new Set([
  "file",
  "generative-ui",
  "heat-graph",
  "image",
  "logos",
  "markdown-text",
  "syntax-highlighter",
  "tooltip-icon-button",
]);

const installName = (name: string) =>
  UNPREFIXED.has(name) ? name : `elements-${name}`;

const installNames = (used: boolean) =>
  manifest.elements
    .filter((entry) => USED_FILES.has(entry.file) === used)
    .map((entry) => installName(entry.name))
    .sort();

interface Table {
  key: string;
  label: string;
  note?: string;
  columns: DataTableColumn[];
  rows: DataTableRow[];
  rowKey: string;
  defaultSort?: { key: string; direction: "asc" | "desc" };
}

const ELEMENTS: Table = {
  key: "elements",
  label: "elements",
  note: "Installed with the shadcn CLI into components/assistant-ui/elements. Used by app means the app imports it; elements means an element the app uses does.",
  columns: [
    { key: "title", label: "Element", priority: "primary" },
    { key: "install", label: "Install name" },
    {
      key: "where",
      label: "Used by",
      format: { kind: "badge", tones: WHERE_TONES },
    },
    { key: "files", label: "Files", format: { kind: "number" } },
  ],
  rows: manifest.elements.map((entry) => ({
    title: entry.title,
    install: installName(entry.name),
    where: where(entry),
    files: entry.usedByApp.length + entry.usedByElements.length,
  })),
  rowKey: "install",
  defaultSort: { key: "title", direction: "asc" },
};

const RUNTIME: Table = {
  key: "runtime",
  label: "runtime imports",
  note: "What the app imports from @assistant-ui/react, @assistant-ui/ai-sdk and assistant-stream.",
  columns: [
    { key: "name", label: "Import", priority: "primary" },
    { key: "package", label: "Package" },
    {
      key: "kind",
      label: "Kind",
      format: { kind: "badge", tones: { value: "success", type: "neutral" } },
    },
    { key: "files", label: "Files", format: { kind: "number" } },
  ],
  rows: manifest.runtime.map((entry) => ({
    name: entry.name,
    package: entry.package,
    kind: entry.kind,
    files: entry.files.length,
  })),
  rowKey: "name",
};

const SUPPORT: Table = {
  key: "support",
  label: "hooks, utils and ui",
  columns: [
    { key: "title", label: "Name", priority: "primary" },
    { key: "kind", label: "Kind", format: { kind: "badge" } },
    {
      key: "where",
      label: "Used by",
      format: { kind: "badge", tones: WHERE_TONES },
    },
    { key: "file", label: "File" },
  ],
  rows: manifest.support.map((entry) => ({
    title: entry.title,
    kind: entry.kind,
    where: where(entry),
    file: entry.file,
  })),
  rowKey: "file",
};

const PACKAGES: Table = {
  key: "packages",
  label: "packages",
  columns: [
    { key: "name", label: "Package", priority: "primary" },
    {
      key: "kind",
      label: "Kind",
      format: {
        kind: "badge",
        tones: { dependency: "success", dev: "neutral" },
      },
    },
    { key: "range", label: "Wanted" },
    { key: "installed", label: "Installed" },
    { key: "used", label: "Used by", format: { kind: "list", max: 3 } },
  ],
  rows: manifest.packages.map((entry) => ({
    name: entry.name,
    kind: entry.dev ? "dev" : "dependency",
    range: entry.range,
    installed: entry.installed ?? "missing",
    used: entry.usedIn,
  })),
  rowKey: "name",
  defaultSort: { key: "name", direction: "asc" },
};

const TOOLS: Table = {
  key: "tools",
  label: "tools",
  note: "Live tools are offered to the real model when an OpenAI key is set; person answers means the reply waits for you; scripted tools only appear in scripted replies.",
  columns: [
    { key: "name", label: "Tool", priority: "primary" },
    { key: "family", label: "Family" },
    {
      key: "access",
      label: "Real model",
      format: {
        kind: "badge",
        tones: {
          live: "success",
          "person answers": "success",
          scripted: "neutral",
        },
      },
    },
    { key: "commands", label: "Commands", format: { kind: "list", max: 3 } },
  ],
  rows: FAMILIES.flatMap((family) => {
    const live = family.liveTools as Record<string, { execute?: unknown }>;
    const names = new Set([
      ...Object.keys(live),
      ...family.scenarios.flatMap((scenario) =>
        scenario.steps.flatMap((step) =>
          step.kind === "tool" ? [step.tool] : [],
        ),
      ),
    ]);
    return [...names].map((name) => ({
      name,
      family: family.label,
      access: !live[name]
        ? "scripted"
        : live[name].execute
          ? "live"
          : "person answers",
      commands: family.scenarios.flatMap((scenario) =>
        scenario.command &&
        scenario.steps.some(
          (step) => step.kind === "tool" && step.tool === name,
        )
          ? [`/${scenario.command}`]
          : [],
      ),
    }));
  }),
  rowKey: "name",
  defaultSort: { key: "family", direction: "asc" },
};

const STORAGE_COLUMNS: DataTableColumn[] = [
  { key: "what", label: "What", priority: "primary" },
  { key: "store", label: "Kept in" },
  { key: "key", label: "Key" },
  { key: "size", label: "Size" },
];

const bytes = (count: number) =>
  count < 1024
    ? `${count} B`
    : count < 1024 * 1024
      ? `${(count / 1024).toFixed(1)} KB`
      : `${(count / 1024 / 1024).toFixed(1)} MB`;

const LABELS: Record<string, string> = {
  "fullchat.settings": "Settings",
  "fullchat.onboarded": "Tour finished",
  "fullchat.sent": "Messages sent today",
  "fullchat.drafts": "Unsent drafts",
};

function readLocal() {
  try {
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith("fullchat."))
      .sort()
      .map((key) => ({
        key,
        size: (window.localStorage.getItem(key) ?? "").length * 2,
      }));
  } catch {
    return [];
  }
}

/** The browser's storage, read when the panel opens and after each reset. */
function useStorageTable(): Table & { reset: (label: string) => void } {
  const [counts, setCounts] = useState<{ chats: number; messages: number }>();
  const [used, setUsed] = useState<number>();
  const [local, setLocal] = useState<{ key: string; size: number }[]>([]);
  const [version, setVersion] = useState("");

  useEffect(() => {
    void savedCounts().then(setCounts, () => {});
    void navigator.storage?.estimate().then(
      (estimate) => setUsed(estimate.usage ?? 0),
      () => {},
    );
    // Browser storage can only be read once the panel is on screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocal(readLocal());
  }, [version]);

  return {
    key: "storage",
    label: "storage",
    note: "Everything the app keeps lives in this browser; only the messages of a reply go to the server.",
    columns: STORAGE_COLUMNS,
    rows: [
      {
        what: counts
          ? `${counts.chats} ${counts.chats === 1 ? "chat" : "chats"}, ${counts.messages} messages`
          : "Saved chats",
        store: "IndexedDB",
        key: "fullchat",
        size: used === undefined ? "–" : `${bytes(used)} (site)`,
      },
      ...local.map((entry) => ({
        what: LABELS[entry.key] ?? entry.key,
        store: "localStorage",
        key: entry.key,
        size: bytes(entry.size),
      })),
    ],
    rowKey: "key",
    reset: (label) => setVersion(`${label}-${Date.now()}`),
  };
}

const matches = (row: DataTableRow, needle: string) =>
  Object.values(row).some((value) =>
    (Array.isArray(value) ? value.join(" ") : String(value ?? ""))
      .toLowerCase()
      .includes(needle),
  );

/** What the app is built from and what it keeps, on one page with search and a filter. */
export function DevPanel() {
  const phone = useIsMobile();
  const storage = useStorageTable();
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("all");
  const needle = useDeferredValue(query.trim().toLowerCase());

  const tables = [ELEMENTS, RUNTIME, SUPPORT, PACKAGES, TOOLS, storage];
  const shown = tables
    .filter((table) => section === "all" || table.key === section)
    .map((table) => ({
      ...table,
      rows: needle
        ? table.rows.filter((row) => matches(row, needle))
        : table.rows,
      columns: phone
        ? table.columns.filter((column) => !WIDE.has(column.key))
        : table.columns,
    }))
    .filter(
      (table) => table.rows.length > 0 || (table.key === "storage" && !needle),
    );
  const total = shown.reduce((sum, table) => sum + table.rows.length, 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={cn(
              field,
              "flex min-w-48 flex-1 items-center gap-2 rounded-xl px-3 py-2",
            )}
          >
            <SearchIcon className="text-muted-foreground size-3.5 shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search elements, imports, packages, tools"
              aria-label="Search"
              className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none"
            />
          </label>
          <Select
            label="Show"
            value={section}
            onValueChange={setSection}
            options={[
              { value: "all", label: "Everything" },
              ...tables.map((table) => ({
                value: table.key,
                label: `${table.label.charAt(0).toUpperCase()}${table.label.slice(1)}`,
                detail: String(table.rows.length),
              })),
            ]}
          />
        </div>
        <p role="status" className="text-muted-foreground px-1 text-xs">
          {needle
            ? `${total} ${total === 1 ? "match" : "matches"}`
            : `${total} rows`}
        </p>
      </div>

      {shown.map((table) => (
        <Section
          key={table.key}
          label={table.label}
          count={table.rows.length}
          {...(table.note ? { note: table.note } : {})}
        >
          {table.key === "elements" && !needle && <ElementLists />}
          {table.rows.length > 0 && (
            <DataTable
              className="max-w-none"
              caption={table.label}
              columns={table.columns}
              rows={table.rows}
              rowKey={table.rowKey}
              {...(table.defaultSort ? { defaultSort: table.defaultSort } : {})}
            />
          )}
          {table.key === "storage" && <Resets onReset={storage.reset} />}
        </Section>
      ))}
    </div>
  );
}

function Section({
  label,
  count,
  note,
  children,
}: {
  label: string;
  count: number;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <span className={cn(mono, "text-muted-foreground")}>{label}</span>
        <span className={cn(mono, "text-muted-foreground tabular-nums")}>
          {count}
        </span>
      </div>
      {note && (
        <p className="text-muted-foreground px-1 text-xs leading-relaxed">
          {note}
        </p>
      )}
      {children}
    </section>
  );
}

/** The install names of the elements the app uses and the ones it doesn't, each ready to copy. */
function ElementLists() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <CopyList label="used" items={installNames(true)} />
      <CopyList label="not used" items={installNames(false)} />
    </div>
  );
}

function CopyList({ label, items }: { label: string; items: string[] }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  const text = items.join("\n");
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3 px-1">
        <span className={cn(mono, "text-muted-foreground")}>{label}</span>
        <span className="flex items-center gap-1">
          <span className={cn(mono, "text-muted-foreground tabular-nums")}>
            {items.length}
          </span>
          <TooltipIconButton
            tooltip={copied ? "Copied" : `Copy the ${label} list`}
            onClick={() =>
              void navigator.clipboard.writeText(text).then(
                () => setCopied(true),
                () => {},
              )
            }
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </TooltipIconButton>
        </span>
      </div>
      <pre
        aria-label={`Elements ${label}`}
        className={cn(
          field,
          mono,
          "max-h-48 overflow-auto rounded-xl px-3 py-2.5 leading-relaxed select-all",
        )}
      >
        {text || "None"}
      </pre>
    </div>
  );
}

function Resets({ onReset }: { onReset: (label: string) => void }) {
  const [done, setDone] = useState("");
  const act = (label: string, run: () => void) => () => {
    try {
      run();
    } catch {
      // Storage can be refused; nothing to undo.
    }
    setDone(label);
    onReset(label);
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          className={quietButton}
          onClick={act("settings", () => {
            window.localStorage.removeItem("fullchat.settings");
            loadSettings();
          })}
        >
          Reset settings
        </button>
        <button
          type="button"
          className={quietButton}
          onClick={act("drafts", () =>
            window.localStorage.removeItem("fullchat.drafts"),
          )}
        >
          Clear drafts
        </button>
        <button
          type="button"
          className={quietButton}
          onClick={act("sent", () => {
            window.localStorage.removeItem("fullchat.sent");
            loadSent();
          })}
        >
          Reset today&apos;s count
        </button>
      </div>
      <p role="status" className="text-muted-foreground min-h-4 px-1 text-xs">
        {done ? "Done." : ""}
      </p>
    </>
  );
}
