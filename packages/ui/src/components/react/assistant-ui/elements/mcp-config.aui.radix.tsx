"use client";

import { type FC, type ReactNode } from "react";
import { createMcpConfigContent, TriggerLabel } from "./mcp-config.shared";
import { Badge } from "@/components/ui/radix/badge";
import { Button, buttonVariants } from "@/components/ui/radix/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/radix/dialog";
import { Input } from "@/components/ui/radix/input";
import { Label } from "@/components/ui/radix/label";
import { Separator } from "@/components/ui/radix/separator";

const McpConfigContent = createMcpConfigContent({
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Badge,
  Separator,
  Label,
  buttonVariants,
  ActionButton: ({ primitive: Primitive, ...props }) => (
    <Primitive asChild>
      <Button {...props} />
    </Primitive>
  ),
  TextField: ({ primitive: Primitive, placeholder, ...props }) => (
    <Primitive {...props} asChild>
      <Input placeholder={placeholder} />
    </Primitive>
  ),
});

export namespace McpConfigDialog {
  export type Props = {
    /** Trigger element. Defaults to a ghost button with a plug icon. */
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
      <DialogTrigger asChild>
        {children ?? (
          <Button
            variant="outline"
            size="sm"
            className="aui-mcp-config-trigger gap-2"
          >
            <TriggerLabel />
          </Button>
        )}
      </DialogTrigger>
      <McpConfigContent />
    </Dialog>
  );
};
McpConfigDialog.displayName = "McpConfigDialog";
