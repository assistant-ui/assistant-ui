"use client";

import { toast } from "sonner";
import { Button } from "@/registry/ui/base/button";
import { Toaster } from "@/registry/ui/base/sonner";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function ToastDemo() {
  const toasterId = "proposed-toast";

  return (
    <div className={frame}>
      <Toaster id={toasterId} position="top-center" />
      <Button
        variant="outline"
        onClick={() =>
          toast("Thread archived", {
            toasterId,
            description: "It stays in the archive until you restore it.",
            action: {
              label: "Undo",
              onClick: () => toast("Thread restored", { toasterId }),
            },
          })
        }
      >
        Archive thread
      </Button>
      <Button
        variant="outline"
        onClick={() => toast.success("Command copied", { toasterId })}
      >
        Copy command
      </Button>
      <Button
        variant="outline"
        onClick={() => toast.error("The model did not respond", { toasterId })}
      >
        Fail a request
      </Button>
    </div>
  );
}

export function ToastTypesDemo() {
  const toasterId = "proposed-toast-types";

  return (
    <div className={frame}>
      <Toaster id={toasterId} position="top-center" />
      <Button
        variant="outline"
        onClick={() =>
          toast.info("A new version of the CLI is available", { toasterId })
        }
      >
        Info
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.warning("This adapter needs an API key", { toasterId })
        }
      >
        Warning
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.promise(new Promise((resolve) => setTimeout(resolve, 1600)), {
            toasterId,
            loading: "Exporting thread…",
            success: "Exported as markdown",
            error: "Export failed",
          })
        }
      >
        Run a promise
      </Button>
    </div>
  );
}
