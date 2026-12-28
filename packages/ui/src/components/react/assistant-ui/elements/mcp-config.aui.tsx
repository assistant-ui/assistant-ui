"use client";

import { isValidElement, type FC, type ReactNode } from "react";
import {
  McpConfigContent,
  TriggerLabel,
  type ActionButtonProps,
  type TextFieldProps,
} from "./mcp-config.shared";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const inputClassName =
  "border-input selection:bg-primary selection:text-primary-foreground file:text-foreground placeholder:text-muted-foreground dark:bg-input/30 h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-1 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40";

const ActionButton: FC<ActionButtonProps> = ({
  primitive: Primitive,
  variant,
  size,
  className,
  ...props
}) => (
  <Primitive
    className={cn(buttonVariants({ variant, size }), className)}
    {...props}
  />
);

const TextField: FC<TextFieldProps> = ({ primitive: Primitive, ...props }) => (
  <Primitive {...props} className={inputClassName} />
);

const primitives = {
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Badge,
  Separator,
  Label,
  buttonVariants,
  ActionButton,
  TextField,
};

export namespace McpConfigDialog {
  export type Props = {
    /** Trigger element. Defaults to an outline button with a plug icon. */
    children?: ReactNode;
  };
}

/**
 * Drop-in MCP server configuration dialog. Lists app-defined connectors and
 * user-added custom servers, with inline auth controls and an add form.
 *
 * Mount the manager once at the root of your app, on the runtime provider
 * itself:
 * ```tsx
 * const config = AuiConfig({ mcp: McpManagerResource({ connectors }) });
 *
 * <AssistantRuntimeProvider runtime={runtime} config={config}>
 *   {children}
 * </AssistantRuntimeProvider>;
 * ```
 * then render `<McpConfigDialog />` anywhere inside it.
 */
export const McpConfigDialog: FC<McpConfigDialog.Props> = ({ children }) => {
  return (
    <Dialog>
      {isValidElement(children) ? (
        <DialogTrigger render={children} />
      ) : (
        <DialogTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="aui-mcp-config-trigger gap-2"
            />
          }
        >
          <TriggerLabel />
        </DialogTrigger>
      )}
      <McpConfigContent primitives={primitives} />
    </Dialog>
  );
};
McpConfigDialog.displayName = "McpConfigDialog";
