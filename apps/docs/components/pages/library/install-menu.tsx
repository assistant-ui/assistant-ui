"use client";

import { Menu } from "@base-ui/react/menu";
import { Fragment, useState } from "react";
import {
  BlocksIcon,
  BotIcon,
  CheckIcon,
  ChevronRightIcon,
  PackageIcon,
  PlugIcon,
  TerminalIcon,
  type LucideIcon,
} from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import {
  hasDialects,
  installCommand,
  PACKAGE_MANAGERS,
  runtimeCommand,
  setPackageManager,
  shadcnCommand,
  usePackageManager,
} from "@/components/pages/library/install";
import {
  control,
  menuItem,
  MenuPopup,
  type PreviewItem,
} from "@/components/pages/library/preview-stage";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";

const separator = "bg-foreground/10 mx-2 my-1 h-px shrink-0";

const indicator = "ms-auto flex ps-3";

function CopyItem({
  icon: Icon,
  title,
  text,
  mono = true,
  onCopy,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  mono?: boolean;
  onCopy: (text: string) => void;
}) {
  return (
    <Menu.Item
      className={cn(
        menuItem,
        "h-auto items-start gap-3 rounded-[0.875rem] py-2",
      )}
      onClick={() => onCopy(text)}
    >
      <Icon className="mt-0.5" />
      <span className="min-w-0">
        <span className="block">{title}</span>
        <span
          className={cn(
            "text-muted-foreground mt-0.5 block text-xs font-normal [overflow-wrap:anywhere]",
            mono && "font-mono [font-variant-ligatures:none]",
          )}
        >
          {/* A word is one box, so a line never ends inside a flag or a package name. */}
          {text.split(" ").map((word, index) => (
            <Fragment key={index}>
              {index > 0 && " "}
              <span className="inline-block max-w-full">{word}</span>
            </Fragment>
          ))}
        </span>
      </span>
    </Menu.Item>
  );
}

/** Everything that installs the item: each build, each command, the prompt for an agent, and the package manager they are written for. */
export function InstallMenu({
  item,
  side = "bottom",
}: {
  item: PreviewItem;
  side?: "top" | "bottom";
}) {
  const { builds } = item;
  const [buildKey, setBuildKey] = useState<string | null>(null);
  const manager = usePackageManager();
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });
  const build = builds.find((entry) => entry.key === buildKey) ?? builds[0];
  const shadcn = build ? shadcnCommand(build.source, manager) : null;

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          disabled={!build}
          render={
            <TooltipIconButton
              tooltip={build ? "Install" : "Not offered by assistant-ui create"}
              side={side}
              className={control}
            />
          }
        >
          {isCopied ? <CheckIcon /> : <TerminalIcon />}
        </Menu.Trigger>
        {build && (
          <MenuPopup
            side={side}
            align="end"
            className="w-80 max-w-[calc(100vw-2rem)]"
          >
            {builds.length > 1 && (
              <>
                <Menu.RadioGroup
                  value={build.key}
                  onValueChange={setBuildKey}
                  className="flex flex-col gap-0.5"
                >
                  {builds.map((entry) => (
                    <Menu.RadioItem
                      key={entry.key}
                      value={entry.key}
                      className={menuItem}
                    >
                      {entry.runtime ? <PlugIcon /> : <BlocksIcon />}
                      {entry.label}
                      <span className="text-muted-foreground font-normal">
                        {entry.runtime
                          ? "Reads the runtime"
                          : "Driven by props"}
                      </span>
                      <Menu.RadioItemIndicator className={indicator}>
                        <CheckIcon className="size-3.5" />
                      </Menu.RadioItemIndicator>
                    </Menu.RadioItem>
                  ))}
                </Menu.RadioGroup>
                <Menu.Separator className={separator} />
              </>
            )}
            <CopyItem
              icon={TerminalIcon}
              title="Copy install command"
              text={installCommand(build.source, manager)}
              onCopy={copyToClipboard}
            />
            {shadcn !== null && (
              <CopyItem
                icon={TerminalIcon}
                title="Copy shadcn command"
                text={shadcn}
                onCopy={copyToClipboard}
              />
            )}
            {build.runtime && (
              <CopyItem
                icon={PlugIcon}
                title="Copy runtime setup command"
                text={runtimeCommand(manager)}
                onCopy={copyToClipboard}
              />
            )}
            {build.prompt !== null && (
              <CopyItem
                icon={BotIcon}
                title="Copy prompt for agents"
                text={build.prompt}
                mono={false}
                onCopy={copyToClipboard}
              />
            )}
            {hasDialects(build.source) && (
              <>
                <Menu.Separator className={separator} />
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger
                    className={cn(
                      menuItem,
                      "data-popup-open:bg-foreground/[0.06]",
                    )}
                  >
                    <PackageIcon />
                    Package manager
                    <span className="text-muted-foreground ms-auto flex items-center gap-1 ps-3 font-normal">
                      {manager}
                      <ChevronRightIcon className="size-3.5!" />
                    </span>
                  </Menu.SubmenuTrigger>
                  <MenuPopup
                    side="inline-end"
                    align="start"
                    className="min-w-28"
                  >
                    <Menu.RadioGroup
                      value={manager}
                      onValueChange={setPackageManager}
                      className="flex flex-col gap-0.5"
                    >
                      {PACKAGE_MANAGERS.map((entry) => (
                        <Menu.RadioItem
                          key={entry}
                          value={entry}
                          closeOnClick={false}
                          className={menuItem}
                        >
                          {entry}
                          <Menu.RadioItemIndicator className={indicator}>
                            <CheckIcon className="size-3.5" />
                          </Menu.RadioItemIndicator>
                        </Menu.RadioItem>
                      ))}
                    </Menu.RadioGroup>
                  </MenuPopup>
                </Menu.SubmenuRoot>
              </>
            )}
          </MenuPopup>
        )}
      </Menu.Root>
      <span className="sr-only" aria-live="polite">
        {isCopied ? "Copied" : ""}
      </span>
    </>
  );
}
