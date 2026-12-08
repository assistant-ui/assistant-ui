"use client";

import type { ComponentType } from "react";
import { DiscordIcon } from "@/components/icons/discord";
import { GitHubIcon } from "@/components/icons/github";
import { GrokIcon } from "@/components/icons/grok";

function Marks({ Icon }: { Icon: ComponentType<{ className?: string }> }) {
  return (
    <div className="text-foreground flex items-end gap-6">
      <Icon className="size-4" />
      <Icon className="size-6" />
      <Icon className="size-10" />
      <Icon className="text-muted-foreground size-10" />
    </div>
  );
}

export function GitHubIconDemo() {
  return <Marks Icon={GitHubIcon} />;
}

export function DiscordIconDemo() {
  return <Marks Icon={DiscordIcon} />;
}

export function GrokIconDemo() {
  return (
    <div className="text-foreground flex flex-col items-center gap-5">
      <GrokIcon className="h-6 w-auto" />
      <GrokIcon className="text-muted-foreground h-10 w-auto" />
    </div>
  );
}
