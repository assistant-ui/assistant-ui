"use client";

import { Menu } from "@base-ui/react/menu";
import {
  BotIcon,
  CheckIcon,
  ChevronRightIcon,
  TerminalIcon,
} from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import {
  hasDialects,
  installCommand,
  PACKAGE_MANAGERS,
  setPackageManager,
  shadcnCommand,
  usePackageManager,
  type InstallBuild,
} from "@/components/pages/library/install";
import {
  control,
  menuItem,
  MenuPopup,
  type PreviewItem,
} from "@/components/pages/library/preview-stage";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";

const indicator = "ms-auto flex ps-3";

export const separator = "bg-foreground/10 mx-2 my-1 h-px shrink-0";

/** The menu items that copy what installs a build: its command in a package manager the docs then remember, the shadcn command, or the prompt for an agent. */
export function InstallItems({
  build,
  onCopy,
}: {
  build: InstallBuild;
  onCopy: (text: string) => void;
}) {
  const manager = usePackageManager();
  const { source } = build;
  const shadcn = shadcnCommand(source, manager);

  return (
    <>
      {hasDialects(source) ? (
        <Menu.SubmenuRoot>
          <Menu.SubmenuTrigger
            className={cn(menuItem, "data-popup-open:bg-foreground/[0.06]")}
          >
            <TerminalIcon />
            Install with
            <ChevronRightIcon className="text-muted-foreground ms-auto size-3.5!" />
          </Menu.SubmenuTrigger>
          <MenuPopup side="inline-end" align="start" className="min-w-32">
            {PACKAGE_MANAGERS.map((entry) => (
              <Menu.Item
                key={entry}
                className={menuItem}
                onClick={() => {
                  setPackageManager(entry);
                  onCopy(installCommand(source, entry));
                }}
              >
                {entry}
                {entry === manager && (
                  <span className={indicator}>
                    <CheckIcon className="size-3.5" />
                    <span className="sr-only">, last used</span>
                  </span>
                )}
              </Menu.Item>
            ))}
            {shadcn !== null && (
              <>
                <Menu.Separator className={separator} />
                <Menu.Item className={menuItem} onClick={() => onCopy(shadcn)}>
                  shadcn
                </Menu.Item>
              </>
            )}
          </MenuPopup>
        </Menu.SubmenuRoot>
      ) : (
        <Menu.Item
          className={menuItem}
          onClick={() => onCopy(installCommand(source, manager))}
        >
          <TerminalIcon />
          Copy install command
        </Menu.Item>
      )}
      {build.prompt !== null && (
        <Menu.Item
          className={menuItem}
          onClick={() => onCopy(build.prompt ?? "")}
        >
          <BotIcon />
          Copy agent prompt
        </Menu.Item>
      )}
    </>
  );
}

/** Copies what installs the item, from its own button. */
export function InstallMenu({
  item,
  side = "bottom",
}: {
  item: PreviewItem;
  side?: "top" | "bottom";
}) {
  const build = item.builds[0];
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });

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
          <MenuPopup side={side} align="end" className="min-w-44">
            <InstallItems build={build} onCopy={copyToClipboard} />
          </MenuPopup>
        )}
      </Menu.Root>
      <span className="sr-only" aria-live="polite">
        {isCopied ? "Copied" : ""}
      </span>
    </>
  );
}
