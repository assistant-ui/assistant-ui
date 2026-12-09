"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { XIcon } from "lucide-react";
import { floating } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { ChoiceMenu, control } from "@/components/pages/library/preview-stage";
import { cn } from "@/lib/utils";
import { CodeBox, SetupStep } from "@/components/pages/library/code-box";
import { McpSetup } from "@/components/pages/library/mcp-setup";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { SetupProvider } from "@/lib/registry";

const REGISTRY_ENTRY = JSON.stringify(
  {
    registries: {
      "@assistant-ui": "https://r.assistant-ui.com/styles/{style}/{name}.json",
    },
  },
  null,
  2,
);

const textLink =
  "text-foreground underline underline-offset-4 hover:no-underline";

const steps = "flex min-w-0 flex-col gap-3";

function Project() {
  return (
    <ol className={steps}>
      <SetupStep title="Initialize">
        <CodeBox label="Initialize" code="npx assistant-ui@latest init" />
      </SetupStep>
      <SetupStep title="Add your key" note="In a .env file.">
        <CodeBox
          label="API key"
          code='OPENAI_API_KEY="sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"'
        />
      </SetupStep>
      <SetupStep title="Start the app">
        <CodeBox label="Start the app" code="npm run dev" />
      </SetupStep>
    </ol>
  );
}

function Registry({ page }: { page: string }) {
  return (
    <ol className={steps}>
      <SetupStep
        title="Add the registry"
        note="So the shadcn CLI picks Radix or Base UI for your style."
      >
        <CodeBox
          label="Registry entry"
          file="components.json"
          code={REGISTRY_ENTRY}
        />
      </SetupStep>
      <SetupStep title="Add components">
        <CodeBox
          label="Add the components"
          code="npx shadcn@latest add @assistant-ui/thread @assistant-ui/thread-list"
        />
      </SetupStep>
      <SetupStep title="Or by address" note="Without the registry entry.">
        <CodeBox
          label="Add the components by address"
          code="npx shadcn@latest add https://r.assistant-ui.com/base/thread.json https://r.assistant-ui.com/base/thread-list.json"
        />
      </SetupStep>
      <SetupStep title="Use it">
        <CodeBox label="Page" file="/app/page.tsx" code={page} />
      </SetupStep>
    </ol>
  );
}

function Model({ providers }: { providers: readonly SetupProvider[] }) {
  const [providerName, setProviderName] = useState(providers[0]?.name);
  const provider =
    providers.find((entry) => entry.name === providerName) ?? providers[0];
  if (!provider) return null;

  return (
    <ol className={steps}>
      <SetupStep title="Provider">
        <div className="flex">
          <ChoiceMenu
            label="Model provider"
            side="bottom"
            align="start"
            value={provider.name}
            options={providers.map((entry) => ({
              key: entry.name,
              label: entry.name,
            }))}
            onChange={setProviderName}
          />
        </div>
      </SetupStep>
      <SetupStep title="Install its SDK">
        <CodeBox label="Install the provider SDK" code={provider.install} />
      </SetupStep>
      <SetupStep title="Add an endpoint">
        <CodeBox
          label="API endpoint"
          file="/app/api/chat/route.ts"
          code={provider.route}
        />
      </SetupStep>
      <SetupStep title="Set variables">
        <CodeBox
          label="Environment variables"
          file="/.env.local"
          code={provider.env}
        />
      </SetupStep>
    </ol>
  );
}

function Skills() {
  return (
    <ol className={steps}>
      <SetupStep title="Every skill">
        <CodeBox
          label="Install every skill"
          code="npx skills add assistant-ui/skills"
        />
      </SetupStep>
      <SetupStep
        title="Just one"
        note={
          <>
            All of them are on the{" "}
            <Link href="/library/skills" className={textLink}>
              Skills page
            </Link>
            .
          </>
        }
      >
        <CodeBox
          label="Install one skill"
          code="npx skills add assistant-ui/skills --skill setup"
        />
      </SetupStep>
    </ol>
  );
}

const PARAM = "setup";
const subscribe = () => () => {};
const readParam = () => new URLSearchParams(window.location.search).get(PARAM);
const readServerParam = () => null;

/** `providers` and `page` are the installation guide's, read at build time. A link ending in `?setup=<tab>` opens the dialog on that tab. */
export function SetupDialog({
  providers,
  page,
}: {
  providers: readonly SetupProvider[];
  page: string;
}) {
  const tabs = [
    {
      key: "project",
      name: "Project",
      intro: "Add a chat to your project with the assistant-ui CLI.",
      content: <Project />,
      more: { label: "installation guide", href: "/docs/installation" },
    },
    {
      key: "registry",
      name: "Registry",
      intro: "Install components with the shadcn CLI instead.",
      content: <Registry page={page} />,
      more: {
        label: "installation guide",
        href: "/docs/manual-installation",
      },
    },
    {
      key: "model",
      name: "Model",
      intro: "The endpoint the chat talks to, for your provider.",
      content: <Model providers={providers} />,
      more: {
        label: "installation guide",
        href: "/docs/manual-installation",
      },
    },
    {
      key: "mcp",
      name: "MCP",
      intro: "Let your coding agent look up the assistant-ui docs.",
      content: <McpSetup />,
      more: { label: "MCP guide", href: "/docs/llm#mcp" },
    },
    {
      key: "skills",
      name: "Skills",
      intro: "Teach your coding agent to build with assistant-ui.",
      content: <Skills />,
      more: { label: "Agent Skills guide", href: "/docs/llm#skills" },
    },
  ];
  const param = useSyncExternalStore(subscribe, readParam, readServerParam);
  const linked = tabs.find((tab) => tab.key === param)?.key;
  const [state, setState] = useState<{ open: boolean; tab: string } | null>(
    null,
  );
  const open = state?.open ?? linked !== undefined;
  const tab = state?.tab ?? linked ?? tabs[0]!.key;

  const active = tabs.find((entry) => entry.key === tab) ?? tabs[0]!;

  return (
    <Dialog open={open} onOpenChange={(next) => setState({ open: next, tab })}>
      <DialogTrigger className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex h-7 items-center rounded-[var(--lib-press,9999px)] px-2 text-sm transition-colors outline-none focus-visible:ring-1">
        Setup
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className={cn(
          floating,
          "flex h-[min(24rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden rounded-[var(--lib-float,18px)] p-0 ring-0 sm:max-w-2xl sm:flex-row",
        )}
      >
        <div className="border-foreground/10 bg-foreground/[0.025] flex shrink-0 flex-col gap-2 border-b p-2 sm:w-40 sm:border-e sm:border-b-0">
          <DialogTitle className="px-2.5 pt-1.5 text-xs font-medium">
            Setup
          </DialogTitle>
          <div
            role="group"
            aria-label="Setup"
            className="flex [scrollbar-width:none] gap-0.5 overflow-x-auto sm:flex-col [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map((entry) => {
              const selected = entry.key === active.key;
              return (
                <button
                  key={entry.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setState({ open, tab: entry.key })}
                  className={cn(
                    "focus-visible:ring-ring/50 h-7 shrink-0 rounded-[var(--lib-press,9999px)] px-2.5 text-start text-xs font-medium transition-colors outline-none select-none focus-visible:ring-2 motion-reduce:transition-none",
                    selected
                      ? "bg-foreground/[0.06] text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {entry.name}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex min-h-11 items-center gap-2 ps-4 pe-1.5">
            <DialogDescription className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
              {active.intro}
            </DialogDescription>
            <Link
              href={active.more.href}
              className="text-muted-foreground hover:text-foreground shrink-0 text-xs transition-colors"
            >
              Guide
            </Link>
            <DialogClose
              render={
                <TooltipIconButton
                  tooltip="Close"
                  side="bottom"
                  className={control}
                />
              }
            >
              <XIcon />
            </DialogClose>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4">
            {active.content}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
