"use client";

import {
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { CodeBox } from "@/components/pages/library/code-box";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radix/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DEFAULT_PROJECT_NAME,
  PACKAGE_MANAGER_STORAGE_KEY,
  getApplyThemeCommands,
  getCreateCommands,
  getInitCommands,
  projectNameIssue,
  templateTakesTheme,
  type CommandsOrIssue,
  type PackageManagerCommands,
} from "./create-command";
import { SwitchRow, compactTabsList } from "./create-panel-pickers";
import {
  type CreateTheme,
  themeCss,
  themeFont,
  themeSummary,
} from "./create-theme";
import { type CreateTemplate, DEFAULT_TEMPLATE } from "./create-types";

const note = "text-muted-foreground text-[13px]";

const TABS = [
  { value: "new", label: "New project" },
  { value: "existing", label: "Existing project" },
  { value: "theme", label: "Theme" },
] as const;

type Tab = (typeof TABS)[number]["value"];

const ARROW_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

const templateCard =
  "border-foreground/10 hover:bg-foreground/[0.025] has-data-[state=checked]:bg-foreground/[0.06] has-focus-visible:ring-ring/50 flex min-w-0 cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-colors has-focus-visible:ring-1";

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
      storageKey={PACKAGE_MANAGER_STORAGE_KEY}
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

function FontNote({ theme }: { theme: CreateTheme }) {
  const font = themeFont(theme);
  if (!font) return null;
  return (
    <p className={note}>
      The theme sets --font-sans to {font.name}. Load {font.name} in your
      project, for example with next/font, and check that no later @theme block
      sets --font-sans again.
    </p>
  );
}

function TemplatePicker({
  templates,
  value,
  onValueChange,
}: {
  templates: readonly CreateTemplate[];
  value: string;
  onValueChange: (value: string) => void;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  // Radix checks the focused radio only while the arrow key is still down, which a quick press can miss.
  const arrowMoveRef = useRef(false);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p id={labelId} className="text-[13px] font-medium">
        Template
      </p>
      <RadioGroup
        aria-labelledby={labelId}
        value={value}
        onValueChange={onValueChange}
        onKeyDown={(event) => {
          arrowMoveRef.current =
            ARROW_KEYS.has(event.key) &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.altKey &&
            !event.shiftKey;
        }}
        className="grid gap-2 sm:grid-cols-2"
      >
        {templates.map((template) => {
          const itemId = `${id}-${template.name}`;
          return (
            <label
              key={template.name}
              htmlFor={itemId}
              className={templateCard}
            >
              <RadioGroupItem
                id={itemId}
                value={template.name}
                aria-labelledby={`${itemId}-title`}
                aria-describedby={`${itemId}-description`}
                onFocus={() => {
                  if (!arrowMoveRef.current) return;
                  arrowMoveRef.current = false;
                  if (template.name !== value) onValueChange(template.name);
                }}
                className="mt-0.5"
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  id={`${itemId}-title`}
                  className="text-foreground text-[13px] leading-5 font-medium"
                >
                  {template.title}
                </span>
                <span
                  id={`${itemId}-description`}
                  className="text-muted-foreground text-xs leading-4"
                >
                  {template.description}
                </span>
              </span>
            </label>
          );
        })}
      </RadioGroup>
    </div>
  );
}

type ProjectOptions = {
  template: string;
  name: string;
  skills: boolean;
  skipInstall: boolean;
};

const DEFAULT_PROJECT_OPTIONS: ProjectOptions = {
  template: DEFAULT_TEMPLATE,
  name: DEFAULT_PROJECT_NAME,
  skills: true,
  skipInstall: false,
};

function NewProject({
  theme,
  templates,
  options,
  onOptionsChange,
}: {
  theme: CreateTheme;
  templates: readonly CreateTemplate[];
  options: ProjectOptions;
  onOptionsChange: (options: ProjectOptions) => void;
}) {
  const nameId = useId();
  const noteId = useId();
  const { template, name, skills, skipInstall } = options;
  const nameIssue = projectNameIssue(name);
  const takesTheme = templateTakesTheme(template);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <TemplatePicker
        templates={templates}
        value={template}
        onValueChange={(next) =>
          onOptionsChange({ ...options, template: next })
        }
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor={nameId} className="text-[13px]">
          Project name
        </Label>
        <Input
          id={nameId}
          value={name}
          onChange={(event) =>
            onOptionsChange({ ...options, name: event.target.value })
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
      <CommandsOrNote
        result={getCreateCommands({
          template,
          theme,
          name,
          skills,
          skipInstall,
        })}
      />
      {takesTheme ? (
        <FontNote theme={theme} />
      ) : (
        <p className={note}>
          The VS Code template follows the editor&apos;s colors, so the theme is
          left out.
        </p>
      )}
    </div>
  );
}

function ExistingProject({ theme }: { theme: CreateTheme }) {
  return (
    <ol className="flex min-w-0 flex-col gap-5">
      <Step index={1} title="Set up assistant-ui">
        <p className={note}>A project already set up can skip this.</p>
        <Commands commands={getInitCommands()} />
      </Step>
      <Step index={2} title="Apply the theme">
        <p className={note}>
          This overwrites the color variables in your global CSS.
        </p>
        <CommandsOrNote result={getApplyThemeCommands(theme)} />
        <FontNote theme={theme} />
      </Step>
    </ol>
  );
}

export function CreateCodeDialog({
  theme,
  templates,
  trigger,
}: {
  theme: CreateTheme;
  templates: readonly CreateTemplate[];
  trigger: ReactElement;
}) {
  const [tab, setTab] = useState<Tab>("new");
  const [options, setOptions] = useState(DEFAULT_PROJECT_OPTIONS);

  return (
    <Dialog>
      <DialogTrigger render={trigger} />
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Get the code</DialogTitle>
          <DialogDescription>{themeSummary(theme)}</DialogDescription>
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
              theme={theme}
              templates={templates}
              options={options}
              onOptionsChange={setOptions}
            />
          </TabsContent>
          <TabsContent value="existing" className="min-w-0">
            <ExistingProject theme={theme} />
          </TabsContent>
          <TabsContent value="theme" className="min-w-0">
            <CodeBox label="Theme" file="globals.css" code={themeCss(theme)} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
