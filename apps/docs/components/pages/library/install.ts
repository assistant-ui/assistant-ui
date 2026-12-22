import { useSyncExternalStore } from "react";

/** What installs a build, before a package manager is picked. */
export type InstallSource =
  | { kind: "registry"; item: string }
  | { kind: "packages"; packages: readonly string[] }
  | { kind: "command"; command: string };

/** One way of building with the item: wired to the runtime, or driven by props. */
export type InstallBuild = {
  key: string;
  label: string;
  prompt: string | null;
  source: InstallSource;
  /** Whether the build needs a runtime set up around it. */
  runtime: boolean;
};

export const PACKAGE_MANAGERS = [
  "npm",
  "pnpm",
  "yarn",
  "bun",
  "xpm",
  "vlt",
] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

const RUNNERS: Record<PackageManager, string> = {
  npm: "npx",
  yarn: "npx",
  pnpm: "pnpm dlx",
  bun: "bunx --bun",
  xpm: "xpx",
  vlt: "vlx",
};

const ADDERS: Record<PackageManager, string> = {
  npm: "npm install",
  yarn: "yarn add",
  pnpm: "pnpm add",
  bun: "bun add",
  xpm: "xpm add",
  vlt: "vlt install",
};

/** Whether the command reads differently per package manager. */
export function hasDialects(source: InstallSource) {
  return source.kind !== "command";
}

export function installCommand(source: InstallSource, manager: PackageManager) {
  if (source.kind === "command") return source.command;
  if (source.kind === "packages")
    return `${ADDERS[manager]} ${source.packages.join(" ")}`;
  return `${RUNNERS[manager]} assistant-ui@latest add ${source.item}`;
}

/** Null for anything the shadcn CLI cannot add. */
export function shadcnCommand(source: InstallSource, manager: PackageManager) {
  return source.kind === "registry"
    ? `${RUNNERS[manager]} shadcn@latest add "@assistant-ui/${source.item}"`
    : null;
}

export function runtimeCommand(manager: PackageManager) {
  return `${RUNNERS[manager]} assistant-ui@latest init`;
}

/** The docs keep the reader's package manager under the same key. */
const STORAGE_KEY = "package-manager";
const CHANGE_EVENT = `command-tabs:${STORAGE_KEY}`;

const subscribe = (notify: () => void) => {
  window.addEventListener(CHANGE_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(CHANGE_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
};

const readPackageManager = (): PackageManager => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return PACKAGE_MANAGERS.find((entry) => entry === stored) ?? "npm";
  } catch {
    return "npm";
  }
};

export function setPackageManager(value: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: value }));
}

export function usePackageManager() {
  return useSyncExternalStore(
    subscribe,
    readPackageManager,
    (): PackageManager => "npm",
  );
}
