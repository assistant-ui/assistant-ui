"use client";

import { Button } from "@/registry/ui/base/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/registry/ui/base/dialog";
import { Input } from "@/registry/ui/base/input";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function DialogDemo() {
  return (
    <div className={frame}>
      <Dialog>
        <DialogTrigger
          render={<Button variant="outline">Rename thread</Button>}
        />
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
            <DialogClose render={<Button variant="ghost">Cancel</Button>} />
            <DialogClose render={<Button>Save</Button>} />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
