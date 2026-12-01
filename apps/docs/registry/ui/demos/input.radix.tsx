"use client";

import { Button } from "@/registry/ui/radix/button";
import { Input } from "@/registry/ui/radix/input";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function InputDemo() {
  return (
    <div className={frame}>
      <div className="flex w-full max-w-64 flex-col gap-2">
        <label
          htmlFor="proposed-email"
          className="text-muted-foreground px-3.5 text-xs font-medium"
        >
          Email
        </label>
        <Input id="proposed-email" type="email" placeholder="you@example.com" />
      </div>
    </div>
  );
}

export function InputWithButtonDemo() {
  return (
    <div className={frame}>
      <div className="flex w-full max-w-72 items-center gap-2">
        <Input type="email" aria-label="Email" placeholder="you@example.com" />
        <Button>Invite</Button>
      </div>
    </div>
  );
}
