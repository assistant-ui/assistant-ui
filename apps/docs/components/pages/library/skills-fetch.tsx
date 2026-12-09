"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Popover } from "@base-ui/react/popover";
import { RefreshCwIcon } from "lucide-react";
import { floating } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { GitHubIcon } from "@/components/icons/github";
import { InstallMenu } from "@/components/pages/library/install-menu";
import { capsule, control } from "@/components/pages/library/preview-stage";
import { useTimeLabel } from "@/components/pages/library/updated-badge";
import { cn } from "@/lib/utils";

const term = "text-muted-foreground";
const link =
  "decoration-foreground/30 hover:decoration-foreground focus-visible:ring-ring/50 rounded-sm underline underline-offset-4 outline-none focus-visible:ring-1";

/** Where the skills come from: the command that installs them all, a link to their repository, and a popover saying which commit was read and when. Where `refresh` is set, the popover can read them again. */
export function SkillsSource({
  fetchedAt,
  source,
  refresh,
}: {
  fetchedAt: string;
  /** The `owner/repo@commit` the skills were read from. */
  source: string;
  /** Whether this server can rewrite the snapshot. */
  refresh: boolean;
}) {
  const router = useRouter();
  const label = useTimeLabel(fetchedAt);
  const [state, setState] = useState<"idle" | "fetching" | "failed">("idle");
  const [repo = "", commit = ""] = source.split("@");
  const repoHref = `https://github.com/${repo}`;

  const command = `npx skills add ${repo}`;

  return (
    <div className={capsule}>
      <InstallMenu
        item={{
          title: "Skills",
          href: "/library/skills",
          builds: [
            {
              key: "skills",
              label: "Skills",
              prompt: `install the assistant-ui skills with \`${command}\``,
              source: { kind: "command", command },
              runtime: false,
            },
          ],
        }}
      />
      <Popover.Root>
        <Popover.Trigger
          render={
            <TooltipIconButton
              tooltip="Last fetched"
              side="bottom"
              className={control}
            />
          }
        >
          <RefreshCwIcon
            className={cn(
              state === "fetching" && "animate-spin motion-reduce:animate-none",
            )}
          />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            side="bottom"
            align="end"
            sideOffset={8}
            collisionPadding={8}
            className="z-50 outline-none"
          >
            <Popover.Popup
              className={cn(
                floating,
                "text-popover-foreground flex w-72 max-w-[calc(100vw-2rem)] origin-(--transform-origin) flex-col gap-3 rounded-[var(--lib-float,18px)] p-4 text-xs outline-none",
                "transition-[opacity,scale] duration-150 data-ending-style:scale-[0.96] data-ending-style:opacity-0 data-starting-style:scale-[0.96] data-starting-style:opacity-0 motion-reduce:transition-none",
              )}
            >
              <Popover.Title className="text-xs font-medium">
                Skills snapshot
              </Popover.Title>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 tabular-nums">
                <dt className={term}>Fetched</dt>
                <dd>
                  <time dateTime={fetchedAt}>{label}</time>
                </dd>
                <dt className={term}>Source</dt>
                <dd>
                  <a
                    href={repoHref}
                    target="_blank"
                    rel="noreferrer"
                    className={link}
                  >
                    {repo}
                  </a>
                </dd>
                <dt className={term}>Commit</dt>
                <dd>
                  <a
                    href={`${repoHref}/commit/${commit}`}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(link, "font-mono")}
                  >
                    {commit.slice(0, 7)}
                  </a>
                </dd>
              </dl>
              {refresh && (
                <button
                  type="button"
                  disabled={state === "fetching"}
                  onClick={async () => {
                    setState("fetching");
                    const response = await fetch(
                      "/api/library/skills/refresh",
                      { method: "POST" },
                    ).catch(() => null);
                    setState(response?.ok ? "idle" : "failed");
                    if (response?.ok) router.refresh();
                  }}
                  className="bg-foreground/[0.06] hover:bg-foreground/10 focus-visible:ring-ring/50 h-7 rounded-[var(--lib-press,9999px)] px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 disabled:opacity-60 motion-reduce:transition-none"
                >
                  {state === "fetching"
                    ? "Fetching skills"
                    : state === "failed"
                      ? "Fetch failed, retry"
                      : "Fetch the newest skills"}
                </button>
              )}
              <span className="sr-only" aria-live="polite">
                {state === "fetching"
                  ? "Fetching skills"
                  : state === "failed"
                    ? "Fetch failed"
                    : ""}
              </span>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <TooltipIconButton
        tooltip={`${repo} on GitHub`}
        side="bottom"
        nativeButton={false}
        render={<a href={repoHref} target="_blank" rel="noreferrer" />}
        className={control}
      >
        <GitHubIcon />
      </TooltipIconButton>
    </div>
  );
}
