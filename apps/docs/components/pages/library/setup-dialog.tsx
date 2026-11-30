"use client";

import { useState, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import { CodeBox } from "@/components/pages/library/code-box";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

const tabsList =
  "*:h-6 *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8";

const note = "text-muted-foreground text-[13px]";

function Step({
  index,
  title,
  children,
}: {
  index: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-col gap-2">
      <p className="text-[13px] font-medium">
        <span className="text-muted-foreground me-2 tabular-nums">{index}</span>
        {title}
      </p>
      {children}
    </li>
  );
}

function QuickStart() {
  return (
    <ol className="flex min-w-0 flex-col gap-4">
      <Step index={1} title="Initialize assistant-ui">
        <CodeBox label="Initialize" code="npx assistant-ui@latest init" />
      </Step>
      <Step index={2} title="Add your API key">
        <p className={note}>Create a .env file with your key.</p>
        <CodeBox
          label="API key"
          code='OPENAI_API_KEY="sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"'
        />
      </Step>
      <Step index={3} title="Start the app">
        <CodeBox label="Start the app" code="npm run dev" />
      </Step>
    </ol>
  );
}

function ManualSetup({
  providers,
  page,
}: {
  providers: readonly SetupProvider[];
  page: string;
}) {
  const [providerName, setProviderName] = useState(providers[0]?.name);
  const provider =
    providers.find((entry) => entry.name === providerName) ?? providers[0];

  return (
    <ol className="flex min-w-0 flex-col gap-5">
      <Step index={1} title="Add the registry">
        <p className={note}>
          In components.json, so the shadcn CLI picks the Radix or Base UI
          components for your style.
        </p>
        <CodeBox
          label="Registry entry"
          file="components.json"
          code={REGISTRY_ENTRY}
        />
      </Step>
      <Step index={2} title="Add assistant-ui">
        <CodeBox
          label="Add the components"
          code="npx shadcn@latest add @assistant-ui/thread @assistant-ui/thread-list"
        />
        <p className={note}>Without the registry entry, add by address:</p>
        <CodeBox
          label="Add the components by address"
          code="npx shadcn@latest add https://r.assistant-ui.com/base/thread.json https://r.assistant-ui.com/base/thread-list.json"
        />
      </Step>
      {provider && (
        <Step index={3} title="Set up the backend endpoint">
          <Tabs
            value={provider.name}
            onValueChange={(value) => setProviderName(String(value))}
            className="min-w-0"
          >
            <TabsList
              aria-label="Model provider"
              className={`${tabsList} max-w-full justify-start overflow-x-auto *:flex-none`}
            >
              {providers.map((entry) => (
                <TabsTrigger key={entry.name} value={entry.name}>
                  {entry.name}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <p className={note}>Install the provider SDK:</p>
          <CodeBox label="Install the provider SDK" code={provider.install} />
          <p className={note}>Add an API endpoint:</p>
          <CodeBox
            label="API endpoint"
            file="/app/api/chat/route.ts"
            code={provider.route}
          />
          <p className={note}>Define environment variables:</p>
          <CodeBox
            label="Environment variables"
            file="/.env.local"
            code={provider.env}
          />
        </Step>
      )}
      <Step index={4} title="Use it in your app">
        <CodeBox label="Page" file="/app/page.tsx" code={page} />
      </Step>
    </ol>
  );
}

/** `providers` and `page` are the installation guide's, read at build time. */
export function SetupDialog({
  providers,
  page,
  trigger,
}: {
  providers: readonly SetupProvider[];
  page: string;
  /** Replaces the default "Setup" control. */
  trigger?: ReactElement;
}) {
  const paths = [
    {
      name: "Quick start",
      intro: "The assistant-ui CLI adds a chat to an existing project.",
      content: <QuickStart />,
    },
    {
      name: "Manual setup",
      intro: "Without the assistant-ui CLI, install with the shadcn CLI.",
      content: <ManualSetup providers={providers} page={page} />,
    },
  ];

  return (
    <Dialog>
      {trigger ? (
        <DialogTrigger render={trigger} />
      ) : (
        <DialogTrigger className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex h-7 items-center rounded-md px-2 text-sm transition-colors outline-none focus-visible:ring-1">
          Setup
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Set up assistant-ui</DialogTitle>
          <DialogDescription>
            Using a coding agent? Tell it to &ldquo;install and set up
            assistant-ui&rdquo;. To do it by hand, follow one of these.
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue={paths[0]!.name} className="min-w-0 gap-3">
          <TabsList className={tabsList}>
            {paths.map((path) => (
              <TabsTrigger key={path.name} value={path.name}>
                {path.name}
              </TabsTrigger>
            ))}
          </TabsList>
          {paths.map((path) => (
            <TabsContent
              key={path.name}
              value={path.name}
              className="flex min-w-0 flex-col gap-4"
            >
              <p className={note}>{path.intro}</p>
              {path.content}
            </TabsContent>
          ))}
        </Tabs>
        <p className={note}>
          More detail on each step is in the{" "}
          <Link
            href="/docs/manual-installation"
            className="text-foreground underline underline-offset-4 hover:no-underline"
          >
            installation guide
          </Link>
          .
        </p>
      </DialogContent>
    </Dialog>
  );
}
