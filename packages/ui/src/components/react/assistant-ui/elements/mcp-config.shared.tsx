"use client";

import { createContext, useContext, type FC, type ReactNode } from "react";
import { useAuiState } from "@assistant-ui/store";
import {
  McpAddFormPrimitive,
  McpManagerPrimitive,
  McpServerPrimitive,
} from "@assistant-ui/react-mcp";
import {
  Loader2Icon,
  PlugIcon,
  PlugZapIcon,
  PlusIcon,
  ServerIcon,
  ShieldAlertIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";

import type { buttonVariants as ButtonVariants } from "@/components/ui/button";
import {
  STATUS_LABEL,
  STATUS_VARIANT,
  useCustomServersSection,
  useServerActionFocus,
  useServerAnnouncement,
  useServerFormFieldIds,
} from "../utils/mcp-config-state";
import { cn } from "@/lib/utils";

export function TriggerLabel() {
  return (
    <>
      <PlugIcon className="size-4" />
      MCP servers
    </>
  );
}

export type ActionButtonProps = {
  primitive:
    | typeof McpServerPrimitive.RemoveButton
    | typeof McpAddFormPrimitive.Cancel
    | typeof McpAddFormPrimitive.Submit;
  type?: "button" | "submit";
  size: "icon" | "sm";
  variant?: "ghost";
  className?: string;
  children: ReactNode;
};

export type TextFieldProps = {
  primitive:
    | typeof McpAddFormPrimitive.NameField
    | typeof McpAddFormPrimitive.UrlField;
  id: string;
  autoFocus?: boolean;
  placeholder: string;
};

type McpConfigPrimitives = {
  DialogContent: FC<{ className: string; children: ReactNode }>;
  DialogHeader: FC<{ children: ReactNode }>;
  DialogTitle: FC<{ children: ReactNode }>;
  DialogDescription: FC<{ children: ReactNode }>;
  Badge: FC<{
    variant: (typeof STATUS_VARIANT)[keyof typeof STATUS_VARIANT];
    children: ReactNode;
  }>;
  Separator: FC;
  Label: FC<{ className: string; htmlFor: string; children: ReactNode }>;
  buttonVariants: typeof ButtonVariants;
  ActionButton: FC<ActionButtonProps>;
  TextField: FC<TextFieldProps>;
};

const PrimitivesContext = createContext<McpConfigPrimitives | null>(null);

function useMcpConfigPrimitives() {
  const primitives = useContext(PrimitivesContext);
  if (!primitives)
    throw new Error(
      "MCP config controls must be rendered inside McpConfigContent.",
    );
  return primitives;
}

export function McpConfigContent({
  primitives,
}: {
  primitives: McpConfigPrimitives;
}) {
  const {
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    Separator,
  } = primitives;
  return (
    <DialogContent className="aui-mcp-config-content sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>MCP servers</DialogTitle>
        <DialogDescription>
          Connect to Model Context Protocol servers to expose their tools to
          this assistant.
        </DialogDescription>
      </DialogHeader>
      <PrimitivesContext.Provider value={primitives}>
        <McpManagerPrimitive.Root>
          <div className="flex flex-col gap-4">
            <ConnectorsSection />
            <Separator />
            <CustomServersSection />
          </div>
        </McpManagerPrimitive.Root>
      </PrimitivesContext.Provider>
    </DialogContent>
  );
}

const ConnectorsSection: FC = () => {
  return (
    <section className="aui-mcp-connectors flex flex-col gap-2">
      <SectionTitle>Connectors</SectionTitle>
      <div className="flex flex-col gap-2 empty:hidden">
        <McpManagerPrimitive.Connectors>
          {() => <ServerCard />}
        </McpManagerPrimitive.Connectors>
      </div>
    </section>
  );
};

const CustomServersSection: FC = () => {
  const { buttonVariants } = useMcpConfigPrimitives();
  const { showForm, listRef, addTriggerRef, onListFocus, openForm, closeForm } =
    useCustomServersSection();

  return (
    <section className="aui-mcp-custom-servers flex flex-col gap-2">
      <SectionTitle>Custom servers</SectionTitle>
      <div
        ref={listRef}
        className="flex flex-col gap-2 empty:hidden"
        onFocus={(e) => onListFocus(e.currentTarget, e.target)}
      >
        <McpManagerPrimitive.CustomServers>
          {() => <ServerCard />}
        </McpManagerPrimitive.CustomServers>
      </div>
      {!showForm && (
        <McpManagerPrimitive.AddCustomTrigger
          ref={addTriggerRef}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "aui-mcp-add-trigger h-9 justify-start gap-2 rounded-lg px-3 text-sm",
          )}
          onClick={openForm}
        >
          <PlusIcon className="size-4" />
          Add server
        </McpManagerPrimitive.AddCustomTrigger>
      )}
      {showForm && <AddServerForm onClose={closeForm} />}
    </section>
  );
};

const SectionTitle: FC<{ children: ReactNode }> = ({ children }) => (
  <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
    {children}
  </h3>
);

const ServerCard: FC = () => {
  const { ActionButton } = useMcpConfigPrimitives();
  return (
    <McpServerPrimitive.Root
      className={cn(
        "aui-mcp-server-card flex flex-col gap-2 rounded-lg border p-3",
        "data-[connection-state=error]:border-destructive/40",
      )}
    >
      <div className="flex items-center gap-3">
        <ServerAvatar />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">
            <McpServerPrimitive.Name />
          </span>
          <StatusLine />
        </div>
        <div className="flex items-center gap-1">
          <ServerActions />
          <ActionButton
            primitive={McpServerPrimitive.RemoveButton}
            variant="ghost"
            size="icon"
            className="aui-mcp-server-remove text-muted-foreground hover:text-destructive size-7"
          >
            <Trash2Icon className="size-4" />
            <span className="sr-only">Remove</span>
          </ActionButton>
        </div>
      </div>
      <ServerError />
      <ServerAnnouncement />
    </McpServerPrimitive.Root>
  );
};

const ServerAvatar: FC = () => {
  const icon = useAuiState((s) => s.mcpServer.icon ?? null);
  const name = useAuiState((s) => s.mcpServer.name);
  return (
    <div className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border">
      {icon ? (
        // A picture allows a native img under Next.js lint. The Next.js-only Image
        // component requires an allowed host for optimization or unoptimized for arbitrary URLs.
        <picture className="contents">
          <img src={icon} alt={name} className="size-full object-cover" />
        </picture>
      ) : (
        <ServerIcon className="size-4" />
      )}
    </div>
  );
};

const StatusLine: FC = () => {
  const { Badge } = useMcpConfigPrimitives();
  const status = useAuiState((s) => s.mcpServer.connectionState);
  const variant = STATUS_VARIANT[status];
  const label = STATUS_LABEL[status];
  return (
    <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
      <Badge variant={variant}>
        {status === "connecting" && (
          <Loader2Icon className="size-3 animate-spin" />
        )}
        {label}
      </Badge>
    </div>
  );
};

const ServerAnnouncement: FC = () => {
  const announcement = useServerAnnouncement();

  return (
    <div role="status" className="sr-only">
      {announcement}
    </div>
  );
};

const ServerError: FC = () => {
  const message = useAuiState((s) => s.mcpServer.lastError?.message ?? null);
  if (!message) return null;
  return (
    <div className="border-destructive/40 bg-destructive/5 text-destructive flex items-start gap-2 rounded-md border px-2 py-1.5 text-xs">
      <ShieldAlertIcon className="mt-0.5 size-3.5 shrink-0" />
      <span className="break-words">{message}</span>
    </div>
  );
};

const ServerActions: FC = () => {
  const { buttonVariants } = useMcpConfigPrimitives();
  const { actionRef, onActionFocus } = useServerActionFocus();

  return (
    <div
      className="flex flex-wrap gap-2"
      onFocus={(e) => onActionFocus(e.target)}
    >
      <McpServerPrimitive.ConnectButton
        ref={actionRef}
        className={cn(
          buttonVariants({ variant: "default", size: "sm" }),
          "aui-mcp-server-connect h-8 gap-2 text-xs",
        )}
      >
        <PlugZapIcon className="size-3.5" />
        Connect
      </McpServerPrimitive.ConnectButton>
      <McpServerPrimitive.OAuthLink
        className={cn(
          buttonVariants({ variant: "default", size: "sm" }),
          "aui-mcp-server-authorize h-8 gap-2 text-xs",
        )}
      >
        Authorize
      </McpServerPrimitive.OAuthLink>
      <McpServerPrimitive.DisconnectButton
        ref={actionRef}
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "aui-mcp-server-disconnect h-8 text-xs",
        )}
      >
        Disconnect
      </McpServerPrimitive.DisconnectButton>
    </div>
  );
};

const AddServerForm: FC<{ onClose: () => void }> = ({ onClose }) => {
  const { ActionButton, TextField } = useMcpConfigPrimitives();
  const fieldIds = useServerFormFieldIds();

  return (
    <McpAddFormPrimitive.Root onSubmitted={onClose} onCancel={onClose}>
      <div className="aui-mcp-add-form flex flex-col gap-3 rounded-lg border p-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-medium">New server</h4>
          <ActionButton
            primitive={McpAddFormPrimitive.Cancel}
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground size-7"
          >
            <XIcon className="size-4" />
            <span className="sr-only">Close form</span>
          </ActionButton>
        </div>
        <FormRow label="Name" htmlFor={fieldIds.name}>
          <TextField
            primitive={McpAddFormPrimitive.NameField}
            autoFocus
            id={fieldIds.name}
            placeholder="My MCP server"
          />
        </FormRow>
        <FormRow label="URL" htmlFor={fieldIds.url}>
          <TextField
            primitive={McpAddFormPrimitive.UrlField}
            id={fieldIds.url}
            placeholder="https://example.com/mcp"
          />
        </FormRow>
        <FormRow label="Auth" htmlFor={fieldIds.auth}>
          <McpAddFormPrimitive.AuthSelect
            id={fieldIds.auth}
            className="aui-mcp-auth-select bg-background h-9 w-full rounded-md border px-2 text-sm"
          />
          <div
            className={cn(
              "[&_[data-mcp-auth-field-label]]:text-xs [&_[data-mcp-auth-field-label]]:font-medium [&>div]:flex [&>div]:flex-col [&>div]:gap-1.5",
              "[&_input]:border-input empty:hidden [&_input]:flex [&_input]:h-9 [&_input]:w-full [&_input]:rounded-md [&_input]:border [&_input]:bg-transparent [&_input]:px-3 [&_input]:py-1 [&_input]:text-sm [&_input]:transition-colors [&_input]:outline-none",
              "[&_input:focus-visible]:border-ring [&_input:focus-visible]:ring-ring/50 [&_input:focus-visible]:ring-[3px]",
              "[&_input[aria-invalid=true]]:border-destructive [&_input[aria-invalid=true]]:ring-destructive/20 dark:[&_input[aria-invalid=true]]:ring-destructive/40",
              "[&_input::placeholder]:text-muted-foreground",
            )}
          >
            <McpAddFormPrimitive.AuthFields />
          </div>
        </FormRow>
        <McpAddFormPrimitive.Error className="text-destructive text-xs" />
        <div className="flex justify-end gap-2">
          <ActionButton
            primitive={McpAddFormPrimitive.Cancel}
            type="button"
            variant="ghost"
            size="sm"
          >
            Cancel
          </ActionButton>
          <ActionButton
            primitive={McpAddFormPrimitive.Submit}
            type="submit"
            size="sm"
          >
            Add server
          </ActionButton>
        </div>
      </div>
    </McpAddFormPrimitive.Root>
  );
};

const FormRow: FC<{
  label: string;
  htmlFor: string;
  children: ReactNode;
}> = ({ label, htmlFor, children }) => {
  const { Label } = useMcpConfigPrimitives();
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs" htmlFor={htmlFor}>
        {label}
      </Label>
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
};
