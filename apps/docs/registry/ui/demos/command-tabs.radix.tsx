"use client";

import { CommandTabs } from "@/registry/ui/radix/command-tabs";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function CommandTabsDemo() {
  return (
    <div className={frame}>
      <CommandTabs
        className="my-0 w-full max-w-xl"
        storageKey="specimen-command-tabs"
        commands={{
          npm: "npm install @assistant-ui/react",
          pnpm: "pnpm add @assistant-ui/react",
          yarn: "yarn add @assistant-ui/react",
          bun: "bun add @assistant-ui/react",
        }}
      />
    </div>
  );
}

export function CommandTabsSyncDemo() {
  return (
    <div className={frame}>
      <div className="flex w-full max-w-xl flex-col gap-4">
        <CommandTabs
          className="my-0 w-full"
          storageKey="specimen-command-tabs"
          commands={{
            npm: "npx assistant-ui init",
            pnpm: "pnpm dlx assistant-ui init",
            yarn: "yarn dlx assistant-ui init",
            bun: "bunx assistant-ui init",
          }}
        />
        <CommandTabs
          className="my-0 w-full"
          storageKey="specimen-command-tabs"
          commands={{
            npm: "npx shadcn@latest add @assistant-ui/thread",
            pnpm: "pnpm dlx shadcn@latest add @assistant-ui/thread",
            yarn: "npx shadcn@latest add @assistant-ui/thread",
            bun: "bunx --bun shadcn@latest add @assistant-ui/thread",
          }}
        />
      </div>
    </div>
  );
}
