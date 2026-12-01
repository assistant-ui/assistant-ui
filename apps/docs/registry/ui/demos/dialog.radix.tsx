"use client";

import { Button } from "@/registry/ui/radix/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/registry/ui/radix/dialog";
import { Input } from "@/registry/ui/radix/input";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function DialogDemo() {
  return (
    <div className={frame}>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline">Rename thread</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename thread</DialogTitle>
            <DialogDescription>
              The new name is visible to everyone in this workspace.
            </DialogDescription>
          </DialogHeader>
          <Input
            defaultValue="Quarterly revenue dashboard"
            aria-label="Thread name"
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button>Save</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
