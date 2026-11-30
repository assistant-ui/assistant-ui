"use client";

import { useId, useState, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import { CodeBox } from "@/components/pages/library/code-box";
import { getPresetById } from "@/components/pages/playground/presets";
import type { BuilderConfig } from "@/components/pages/playground/types";
import { CommandTabs } from "@/components/ui/command-tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DEFAULT_PROJECT_NAME,
  getAddCommands,
  getApplyLookCommands,
  getCreateCommands,
  getInitCommands,
  getLook,
  getPlaygroundHref,
  getThemeCss,
  projectNameIssue,
  type CommandsOrIssue,
  type PackageManagerCommands,
} from "./create-command";
import { SwitchRow, compactTabsList } from "./create-panel-pickers";
import type { CreateTemplate } from "./create-types";

const note = "text-muted-foreground text-[13px]";

// Shared with the docs' install tabs so the reader's package manager carries across the site.
const STORAGE_KEY = "package-manager";

const TABS = [
  { value: "new", label: "New project" },
  { value: "existing", label: "Existing project" },
  { value: "theme", label: "Theme" },
] as const;

type Tab = (typeof TABS)[number]["value"];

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

function Commands({ commands }: { commands: PackageManagerCommands }) {
  return (
    <CommandTabs
      commands={commands}
      storageKey={STORAGE_KEY}
      className="my-0"
    />
  );
}

function CommandsOrNote({ result }: { result: CommandsOrIssue }) {
  return result.ok ? (
    <Commands commands={result.commands} />
  ) : (
    <p role="status" className={note}>
      {result.issue}
    </p>
  );
}

function countFeatures(components: BuilderConfig["components"]) {
  const { actionBar, ...rest } = components;
  return [...Object.values(rest), ...Object.values(actionBar)].filter(
    (value) => value === true,
  ).length;
}

function lookName(config: BuilderConfig) {
  const look = getLook(config);
  if (look.kind === "preset") return getPresetById(look.id)?.name ?? look.id;
  return "Custom";
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

type ProjectOptions = {
  projectName: string;
  skills: boolean;
  skipInstall: boolean;
};

const DEFAULT_PROJECT_OPTIONS: ProjectOptions = {
  projectName: DEFAULT_PROJECT_NAME,
  skills: true,
  skipInstall: false,
};

function NewProject({
  template,
  config,
  addCommands,
  options,
  onOptionsChange,
}: {
  template: string;
  config: BuilderConfig;
  addCommands: PackageManagerCommands | null;
  options: ProjectOptions;
  onOptionsChange: (options: ProjectOptions) => void;
}) {
  const nameId = useId();
  const noteId = useId();
  const { projectName, skills, skipInstall } = options;
  const nameIssue = projectNameIssue(projectName);

  const create = getCreateCommands({
    template,
    config,
    projectName,
    skills,
    skipInstall,
  });

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={nameId} className="text-[13px]">
          Project name
        </Label>
        <Input
          id={nameId}
          value={projectName}
          onChange={(event) =>
            onOptionsChange({ ...options, projectName: event.target.value })
          }
          spellCheck={false}
          autoComplete="off"
          aria-invalid={nameIssue !== undefined}
          {...(nameIssue !== undefined && { "aria-describedby": noteId })}
          className="h-8 font-mono"
        />
        {nameIssue !== undefined && (
          <p id={noteId} className={note}>
            {nameIssue} The command uses {DEFAULT_PROJECT_NAME}.
          </p>
        )}
      </div>
      <div className="-mx-2 flex flex-col">
        <SwitchRow
          label="Install agent skills"
          checked={skills}
          onCheckedChange={(next) =>
            onOptionsChange({ ...options, skills: next })
          }
        />
        <SwitchRow
          label="Skip installing dependencies"
          checked={skipInstall}
          onCheckedChange={(next) =>
            onOptionsChange({ ...options, skipInstall: next })
          }
        />
      </div>
      <CommandsOrNote result={create} />
      {addCommands && (
        <>
          <p className={note}>Then, inside the new folder:</p>
          <Commands commands={addCommands} />
        </>
      )}
    </div>
  );
}

function ExistingProject({
  config,
  addCommands,
}: {
  config: BuilderConfig;
  addCommands: PackageManagerCommands | null;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ol className="flex min-w-0 flex-col gap-5">
        <Step index={1} title="Set up assistant-ui">
          <p className={note}>A project already set up can skip this.</p>
          <Commands commands={getInitCommands()} />
        </Step>
        <Step index={2} title="Apply the look">
          <CommandsOrNote result={getApplyLookCommands(config)} />
        </Step>
        {addCommands && (
          <Step index={3} title="Add the components">
            <Commands commands={addCommands} />
          </Step>
        )}
      </ol>
      <p className={note}>The template applies to new projects only.</p>
    </div>
  );
}

function Theme({ config }: { config: BuilderConfig }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <CodeBox
        label="Theme variables"
        file="globals.css"
        code={getThemeCss(config)}
      />
      <p className={note}>
        <Link
          href={getPlaygroundHref(config)}
          className="text-foreground underline underline-offset-4 hover:no-underline"
        >
          Open in the playground
        </Link>
      </p>
    </div>
  );
}

export function CreateCodeDialog({
  template,
  templates,
  config,
  add,
  trigger,
}: {
  template: string;
  templates: readonly CreateTemplate[];
  config: BuilderConfig;
  add: readonly string[];
  trigger: ReactElement;
}) {
  const [tab, setTab] = useState<Tab>("new");
  const [options, setOptions] = useState(DEFAULT_PROJECT_OPTIONS);
  const templateTitle =
    templates.find((entry) => entry.name === template)?.title ?? template;
  const addCommands = getAddCommands(add);

  const summary = [
    `${templateTitle} template`,
    `${lookName(config)} look`,
    `${plural(countFeatures(config.components), "feature", "features")} on`,
    add.length === 0
      ? "No components"
      : plural(add.length, "component", "components"),
  ].join(" · ");

  return (
    <Dialog>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Get the code</DialogTitle>
          <DialogDescription>{summary}</DialogDescription>
        </DialogHeader>
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as Tab)}
          className="min-w-0 gap-3"
        >
          <TabsList className={compactTabsList}>
            {TABS.map((entry) => (
              <TabsTrigger key={entry.value} value={entry.value}>
                {entry.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="new" className="min-w-0">
            <NewProject
              template={template}
              config={config}
              addCommands={addCommands}
              options={options}
              onOptionsChange={setOptions}
            />
          </TabsContent>
          <TabsContent value="existing" className="min-w-0">
            <ExistingProject config={config} addCommands={addCommands} />
          </TabsContent>
          <TabsContent value="theme" className="min-w-0">
            <Theme config={config} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
