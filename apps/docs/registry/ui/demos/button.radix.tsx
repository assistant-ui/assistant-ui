"use client";

import { PlusIcon, SettingsIcon } from "lucide-react";
import { Button } from "@/registry/ui/radix/button";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function ButtonDemo() {
  return (
    <div className={frame}>
      <Button>Read the docs</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button size="sm">Small</Button>
    </div>
  );
}

export function ButtonSizesDemo() {
  return (
    <div className={frame}>
      <Button size="xs">Extra small</Button>
      <Button size="sm">Small</Button>
      <Button>Default</Button>
      <Button size="lg">Large</Button>
    </div>
  );
}

export function ButtonIconDemo() {
  return (
    <div className={frame}>
      <Button size="icon" aria-label="Settings">
        <SettingsIcon />
      </Button>
      <Button size="icon-sm" variant="secondary" aria-label="Settings">
        <SettingsIcon />
      </Button>
      <Button size="icon-xs" variant="ghost" aria-label="Settings">
        <SettingsIcon />
      </Button>
      <Button variant="outline">
        <PlusIcon />
        New thread
      </Button>
    </div>
  );
}
