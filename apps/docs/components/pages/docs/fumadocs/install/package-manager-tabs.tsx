"use client";

import { Suspense, useRef } from "react";
import { analytics } from "@/lib/analytics";
import { lazyComponent } from "@/lib/lazy-component";

// Install tabs sit on dozens of docs pages, and the kit's CommandTabs brings
// Shiki's themes and regex engine with it. Loading it lazily keeps that out of
// every docs page's first-load JS; the server still renders the tabs. Until the
// chunk arrives on the client (a cart sheet opened by a click, a client
// navigation), or if it fails to load, the plain command stands in.
function PlainCommand({ commands }: { commands: Record<string, string> }) {
  return (
    <figure className="my-4">
      <pre className="overflow-x-auto font-mono text-sm">
        <code>{Object.values(commands)[0]}</code>
      </pre>
    </figure>
  );
}

const KitCommandTabs = lazyComponent(
  () => import("@/components/ui/command-tabs").then((mod) => mod.CommandTabs),
  PlainCommand,
);

const PACKAGE_MANAGERS = ["npm", "pnpm", "yarn", "bun", "xpm", "vlt"] as const;
type PackageManager = (typeof PACKAGE_MANAGERS)[number];

// Expo CLI picks npm, yarn, pnpm or bun from the lockfile and falls back to npm.
type ExpoPackageManager = Exclude<PackageManager, "vlt">;
const EXPO_PACKAGE_MANAGERS = PACKAGE_MANAGERS.filter(
  (pm): pm is ExpoPackageManager => pm !== "vlt",
);

function getInstallCommand(pm: PackageManager, packages: string[]): string {
  const pkgList = packages.join(" ");
  switch (pm) {
    case "npm":
      return `npm install ${pkgList}`;
    case "yarn":
      return `yarn add ${pkgList}`;
    case "pnpm":
      return `pnpm add ${pkgList}`;
    case "bun":
      return `bun add ${pkgList}`;
    case "xpm":
      return `xpm add ${pkgList}`;
    case "vlt":
      return `vlt install ${pkgList}`;
  }
}

function getShadcnCommand(pm: PackageManager, urls: string[]): string {
  const urlList = urls.join(" ");
  switch (pm) {
    case "npm":
    case "yarn":
      return `npx shadcn@latest add ${urlList}`;
    case "pnpm":
      return `pnpm dlx shadcn@latest add ${urlList}`;
    case "bun":
      return `bunx --bun shadcn@latest add ${urlList}`;
    case "xpm":
      return `xpx shadcn@latest add ${urlList}`;
    case "vlt":
      return `vlx shadcn@latest add ${urlList}`;
  }
}

function getExpoInstallCommand(
  pm: ExpoPackageManager,
  packages: string[],
): string {
  const pkgList = packages.join(" ");
  switch (pm) {
    case "npm":
      return `npx expo install ${pkgList}`;
    case "yarn":
      return `npx expo install --yarn ${pkgList}`;
    case "pnpm":
      return `npx expo install --pnpm ${pkgList}`;
    case "bun":
      return `npx expo install --bun ${pkgList}`;
    case "xpm":
      return `xpx expo install ${pkgList}`;
  }
}

function getAssistantUiAddCommand(pm: PackageManager, items: string[]): string {
  const itemList = items.join(" ");
  switch (pm) {
    case "npm":
    case "yarn":
      return `npx assistant-ui@latest add ${itemList}`;
    case "pnpm":
      return `pnpm dlx assistant-ui@latest add ${itemList}`;
    case "bun":
      return `bunx --bun assistant-ui@latest add ${itemList}`;
    case "xpm":
      return `xpx assistant-ui@latest add ${itemList}`;
    case "vlt":
      return `vlx assistant-ui@latest add ${itemList}`;
  }
}

function CommandTabs<T extends PackageManager>({
  getCommand,
  packageManagers,
}: {
  getCommand: (pm: T) => string;
  packageManagers: readonly T[];
}) {
  const lastPicked = useRef<string | null>(null);
  const commands = Object.fromEntries(
    packageManagers.map((pm) => [pm, getCommand(pm)]),
  );

  return (
    <Suspense fallback={<PlainCommand commands={commands} />}>
      <KitCommandTabs
        className="my-4"
        commands={commands}
        storageKey="package-manager"
        onValueChange={(value) => {
          if (value === lastPicked.current) return;
          lastPicked.current = value;
          analytics.install.packageManagerSelected(value as PackageManager);
        }}
      />
    </Suspense>
  );
}

export function PackageManagerTabs({
  packages,
}: {
  packages: string[];
}): React.ReactElement {
  return (
    <CommandTabs
      packageManagers={PACKAGE_MANAGERS}
      getCommand={(pm) => getInstallCommand(pm, packages)}
    />
  );
}

export function ExpoInstallTabs({
  packages,
}: {
  packages: string[];
}): React.ReactElement {
  return (
    <CommandTabs
      packageManagers={EXPO_PACKAGE_MANAGERS}
      getCommand={(pm) => getExpoInstallCommand(pm, packages)}
    />
  );
}

export function AssistantUiAddTabs({
  items,
}: {
  items: string[];
}): React.ReactElement {
  return (
    <CommandTabs
      packageManagers={PACKAGE_MANAGERS}
      getCommand={(pm) => getAssistantUiAddCommand(pm, items)}
    />
  );
}

export function ShadcnInstallTabs({
  urls,
}: {
  urls: string[];
}): React.ReactElement {
  return (
    <CommandTabs
      packageManagers={PACKAGE_MANAGERS}
      getCommand={(pm) => getShadcnCommand(pm, urls)}
    />
  );
}
