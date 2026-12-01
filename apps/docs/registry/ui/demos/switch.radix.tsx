"use client";

import { Switch } from "@/registry/ui/radix/switch";

const frame = "flex flex-wrap items-center justify-center gap-6 p-10";
const row = "flex items-center gap-2.5 text-[13px]";

export function SwitchDemo() {
  return (
    <div className={frame}>
      <label className={row}>
        <Switch defaultChecked />
        Streaming
      </label>
      <label className={row}>
        <Switch size="sm" />
        Compact
      </label>
    </div>
  );
}

export function SwitchSizesDemo() {
  return (
    <div className={frame}>
      <label className={row}>
        <Switch defaultChecked />
        Default
      </label>
      <label className={row}>
        <Switch size="sm" defaultChecked />
        Small
      </label>
      <label className={`${row} text-muted-foreground`}>
        <Switch disabled />
        Disabled
      </label>
    </div>
  );
}
