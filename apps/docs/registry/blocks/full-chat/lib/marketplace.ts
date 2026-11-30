import { createStore, useStore } from "./store";

/*
 * The Marketplace: skills (a task the assistant knows how to do, run as a
 * / command), connectors (MCP servers, listed on the Connectors page once
 * added) and plugins (a skill and connector bundle). Kept in this browser.
 */

const KEY = "fullchat.marketplace";

export type ConnectorStatus = "connected" | "connecting" | "needs-auth";

interface Base {
  id: string;
  name: string;
  description: string;
}

export interface Skill extends Base {
  kind: "skill";
  command: string;
  prompt: string;
}

export interface Connector extends Base {
  kind: "connector";
  /** "http" runs remotely and needs a sign-in; "stdio" runs on this machine. */
  transport: "http" | "stdio";
  tools: readonly string[];
}

export interface Plugin extends Base {
  kind: "plugin";
  /** The skills and connectors it adds. */
  includes: readonly string[];
}

export type Listing = Skill | Connector | Plugin;

export const SKILLS: readonly Skill[] = [
  {
    kind: "skill",
    id: "release-notes",
    name: "Release notes",
    description: "Turn a list of changes into notes people read",
    command: "release-notes",
    prompt: "Write release notes from these changes:\n\n",
  },
  {
    kind: "skill",
    id: "meeting-notes",
    name: "Meeting notes",
    description: "Sum up a meeting into decisions and next steps",
    command: "meeting-notes",
    prompt: "Sum up this meeting into decisions and next steps:\n\n",
  },
  {
    kind: "skill",
    id: "brand-voice",
    name: "Brand voice",
    description: "Rewrite a draft in a clear, friendly house style",
    command: "brand-voice",
    prompt: "Rewrite this in a clear, friendly house style:\n\n",
  },
  {
    kind: "skill",
    id: "analyze-csv",
    name: "Data analysis",
    description: "Read a table and chart what stands out",
    command: "analyze-csv",
    prompt: "Read this table and chart what stands out:\n\n",
  },
];

export const CONNECTORS: readonly Connector[] = [
  {
    kind: "connector",
    id: "github",
    name: "GitHub",
    description: "Search issues, open pull requests and read files",
    transport: "http",
    tools: ["search_issues", "create_pull_request", "get_file"],
  },
  {
    kind: "connector",
    id: "calendar",
    name: "Calendar",
    description: "Read and add events",
    transport: "http",
    tools: ["list_events", "create_event"],
  },
  {
    kind: "connector",
    id: "files",
    name: "Local files",
    description: "Read and search files on this machine",
    transport: "stdio",
    tools: ["read_file", "list_directory", "search_files"],
  },
  {
    kind: "connector",
    id: "slack",
    name: "Slack",
    description: "Search messages and post to channels",
    transport: "http",
    tools: ["search_messages", "post_message"],
  },
  {
    kind: "connector",
    id: "drive",
    name: "Google Drive",
    description: "Find and read docs, sheets and slides",
    transport: "http",
    tools: ["search_files", "read_document"],
  },
  {
    kind: "connector",
    id: "notion",
    name: "Notion",
    description: "Search and read pages",
    transport: "http",
    tools: ["search_pages", "read_page"],
  },
  {
    kind: "connector",
    id: "linear",
    name: "Linear",
    description: "Triage issues and plan cycles",
    transport: "http",
    tools: ["list_issues", "create_issue", "update_issue"],
  },
  {
    kind: "connector",
    id: "sentry",
    name: "Sentry",
    description: "Look into errors and the events behind them",
    transport: "http",
    tools: ["list_issues", "get_event"],
  },
  {
    kind: "connector",
    id: "postgres",
    name: "Postgres",
    description: "Query a database and read its tables",
    transport: "stdio",
    tools: ["query", "list_tables"],
  },
];

export const PLUGINS: readonly Plugin[] = [
  {
    kind: "plugin",
    id: "engineering",
    name: "Engineering",
    description: "Release notes, with GitHub and Sentry",
    includes: ["release-notes", "github", "sentry"],
  },
  {
    kind: "plugin",
    id: "product",
    name: "Product",
    description: "Meeting notes, with Linear and Notion",
    includes: ["meeting-notes", "linear", "notion"],
  },
  {
    kind: "plugin",
    id: "data",
    name: "Data",
    description: "Data analysis, with Postgres and Google Drive",
    includes: ["analyze-csv", "postgres", "drive"],
  },
];

const LISTINGS: readonly Listing[] = [...SKILLS, ...CONNECTORS, ...PLUGINS];
const find = (id: string) => LISTINGS.find((entry) => entry.id === id);

/** A connector's sign-in state, or "added" for a skill or plugin. */
export type AddedStatus = ConnectorStatus | "added";

/** What has been added, by id, and the plugin that brought it in, if one did. */
interface Entry {
  status: AddedStatus;
  via?: string;
}
type Added = Readonly<Record<string, Entry>>;

const DEFAULTS: Added = {
  github: { status: "needs-auth" },
  calendar: { status: "needs-auth" },
  files: { status: "connected" },
};

const added = createStore<Added>(DEFAULTS);

export const useAdded = () => useStore(added);

const isStatus = (value: unknown): value is AddedStatus =>
  value === "connected" ||
  value === "connecting" ||
  value === "needs-auth" ||
  value === "added";

const readEntry = (value: unknown): Entry | undefined => {
  if (!value || typeof value !== "object") return undefined;
  const { status, via } = value as Record<string, unknown>;
  if (!isStatus(status)) return undefined;
  // A sign-in cut short by a reload starts over.
  const entry: Entry = {
    status: status === "connecting" ? "needs-auth" : status,
  };
  return typeof via === "string" ? { ...entry, via } : entry;
};

export function loadMarketplace() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object")
      added.set(
        Object.fromEntries(
          Object.entries(saved as Record<string, unknown>).flatMap(
            ([id, value]) => {
              const entry = readEntry(value);
              return find(id) && entry ? [[id, entry]] : [];
            },
          ),
        ),
      );
  } catch {
    // Unreadable or blocked storage keeps the defaults.
  }
}

function save(next: Added) {
  added.set(next);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The change holds until the page reloads.
  }
}

/** A connector on this machine is ready; a remote one waits for a sign-in. */
const firstStatus = (listing: Listing): AddedStatus =>
  listing.kind !== "connector"
    ? "added"
    : listing.transport === "stdio"
      ? "connected"
      : "needs-auth";

/** Adds a listing; a plugin also adds what it includes that isn't added yet. */
export function addListing(listing: Listing) {
  const current = added.get();
  const parts = listing.kind === "plugin" ? listing.includes : [];
  save({
    ...current,
    ...Object.fromEntries(
      parts.flatMap((id) => {
        const part = find(id);
        return part && !current[id]
          ? [[id, { status: firstStatus(part), via: listing.id }]]
          : [];
      }),
    ),
    [listing.id]: { status: firstStatus(listing) },
  });
}

/**
 * Removes a listing. A plugin takes out what it brought in, unless another
 * added plugin includes it too, which then holds on to it.
 */
export function removeListing(id: string) {
  const next: Record<string, Entry> = {};
  for (const [key, entry] of Object.entries(added.get())) {
    if (key === id) continue;
    if (entry.via !== id) {
      next[key] = entry;
      continue;
    }
    const other = PLUGINS.find(
      (plugin) =>
        plugin.id !== id &&
        added.get()[plugin.id] &&
        plugin.includes.includes(key),
    );
    if (other) next[key] = { ...entry, via: other.id };
  }
  save(next);
}

function setStatus(id: string, status: ConnectorStatus) {
  const entry = added.get()[id];
  if (entry) save({ ...added.get(), [id]: { ...entry, status } });
}

/** Signs in to a remote connector; the demo connects after a moment. */
export function authorizeConnector(id: string) {
  setStatus(id, "connecting");
  setTimeout(() => {
    if (added.get()[id]?.status === "connecting") setStatus(id, "connected");
  }, 1200);
}
