"use client";

import {
  AssistantRuntimeProvider,
  AuiConfig,
  useLocalRuntime,
  type ChatModelAdapter,
} from "@assistant-ui/react";
import {
  defineConnector,
  McpAddFormPrimitive,
  McpManagerPrimitive,
  McpManagerResource,
  McpMemoryStorage,
  McpServerPrimitive,
  type MCPConnectionState,
} from "@assistant-ui/react-mcp";
import { useAuiState } from "@assistant-ui/store";
import { PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import {
  STATUS_LABEL,
  STATUS_VARIANT,
  useCustomServersSection,
  useServerActionFocus,
  useServerAnnouncement,
  useServerFormFieldIds,
} from "@/components/assistant-ui/utils/mcp-config-state";
import {
  field,
  fieldInteractive,
  ghostButton,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const CONNECTORS = [
  defineConnector({
    id: "local-test",
    name: "Local test MCP",
    url: "http://localhost:8787/mcp",
    auth: { type: "none" },
  }),
];

const STATES = Object.keys(STATUS_LABEL) as MCPConnectionState[];

const VARIANT_CLASS: Record<
  (typeof STATUS_VARIANT)[MCPConnectionState],
  string
> = {
  default: "bg-foreground text-background",
  secondary: cn(field, "text-muted-foreground"),
  destructive: "bg-destructive/10 text-destructive",
};

const model: ChatModelAdapter = {
  async run() {
    return { content: [{ type: "text", text: "" }] };
  },
};

const inputClass = cn(
  field,
  "focus-visible:ring-foreground/20 w-full min-w-0 rounded-lg px-3 py-2 text-[13px] outline-none focus-visible:ring-1",
);

const smallButton =
  "focus-visible:ring-foreground/20 h-7 rounded-lg px-2.5 text-xs outline-none focus-visible:ring-1";

function StatusBadge({ state }: { state: MCPConnectionState }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
        VARIANT_CLASS[STATUS_VARIANT[state]],
      )}
    >
      {STATUS_LABEL[state]}
    </span>
  );
}

function ServerStatus() {
  const state = useAuiState((s) => s.mcpServer.connectionState);
  return <StatusBadge state={state} />;
}

function ServerUrl() {
  const url = useAuiState((s) => s.mcpServer.url);
  return (
    <span className={cn(mono, "text-muted-foreground block truncate")}>
      {url}
    </span>
  );
}

function ServerError() {
  const message = useAuiState((s) => s.mcpServer.lastError?.message ?? null);
  if (!message) return null;
  return <p className="text-destructive text-xs break-words">{message}</p>;
}

function ServerAnnouncement() {
  const announcement = useServerAnnouncement();
  return (
    <p className="text-muted-foreground flex min-h-4 gap-1.5 text-xs">
      <span aria-hidden>Announced</span>
      <span role="status" className="text-foreground">
        {announcement}
      </span>
    </p>
  );
}

function ServerActions() {
  const { actionRef, onActionFocus } = useServerActionFocus();
  return (
    <div
      className="flex gap-1"
      onFocus={(event) => onActionFocus(event.target)}
    >
      <McpServerPrimitive.ConnectButton
        ref={actionRef}
        className={cn(inkButton, smallButton)}
      >
        Connect
      </McpServerPrimitive.ConnectButton>
      <McpServerPrimitive.OAuthLink
        className={cn(inkButton, smallButton, "flex items-center")}
      >
        Authorize
      </McpServerPrimitive.OAuthLink>
      <McpServerPrimitive.DisconnectButton
        ref={actionRef}
        className={cn(fieldInteractive, smallButton)}
      >
        Disconnect
      </McpServerPrimitive.DisconnectButton>
    </div>
  );
}

function ServerCard() {
  return (
    <McpServerPrimitive.Root
      className={cn(paper, "flex flex-col gap-1.5 rounded-2xl px-3.5 py-3")}
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-medium">
            <McpServerPrimitive.Name />
          </span>
          <ServerUrl />
        </div>
        <ServerStatus />
      </div>
      <div className="flex items-center justify-between gap-2">
        <ServerActions />
        <McpServerPrimitive.RemoveButton className={cn(ghostButton, "size-7")}>
          <Trash2Icon aria-hidden className="size-3.5" />
          <span className="sr-only">Remove</span>
        </McpServerPrimitive.RemoveButton>
      </div>
      <ServerError />
      <ServerAnnouncement />
    </McpServerPrimitive.Root>
  );
}

function FormRow({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-muted-foreground text-xs">
        {label}
      </label>
      {children}
    </div>
  );
}

function AddServerForm({ onClose }: { onClose: () => void }) {
  const ids = useServerFormFieldIds();
  return (
    <McpAddFormPrimitive.Root
      onSubmitted={onClose}
      onCancel={onClose}
      className={cn(paper, "flex flex-col gap-3 rounded-2xl p-3.5")}
    >
      <div className="flex items-center justify-between">
        <span className="text-[13.5px] font-medium">New server</span>
        <McpAddFormPrimitive.Cancel
          type="button"
          className={cn(ghostButton, "size-7")}
        >
          <XIcon aria-hidden className="size-3.5" />
          <span className="sr-only">Close form</span>
        </McpAddFormPrimitive.Cancel>
      </div>
      <FormRow label="Name" htmlFor={ids.name}>
        <McpAddFormPrimitive.NameField
          autoFocus
          id={ids.name}
          placeholder="Issue tracker"
          className={inputClass}
        />
      </FormRow>
      <FormRow label="URL" htmlFor={ids.url}>
        <McpAddFormPrimitive.UrlField
          id={ids.url}
          placeholder="https://example.com/mcp"
          className={inputClass}
        />
      </FormRow>
      <FormRow label="Auth" htmlFor={ids.auth}>
        <McpAddFormPrimitive.AuthSelect id={ids.auth} className={inputClass} />
        <div className="[&_input]:bg-foreground/[0.04] dark:[&_input]:bg-foreground/[0.06] [&_input:focus-visible]:ring-foreground/20 [&_[data-mcp-auth-field-label]]:text-muted-foreground flex flex-col gap-1 empty:hidden [&_[data-mcp-auth-field-label]]:text-xs [&_input]:w-full [&_input]:rounded-lg [&_input]:px-3 [&_input]:py-2 [&_input]:text-[13px] [&_input]:outline-none [&_input:focus-visible]:ring-1 [&>div]:flex [&>div]:flex-col [&>div]:gap-1">
          <McpAddFormPrimitive.AuthFields />
        </div>
      </FormRow>
      <McpAddFormPrimitive.Error className="text-destructive text-xs" />
      <div className="flex justify-end gap-1.5">
        <McpAddFormPrimitive.Cancel
          type="button"
          className={cn(ghostButton, smallButton)}
        >
          Cancel
        </McpAddFormPrimitive.Cancel>
        <McpAddFormPrimitive.Submit
          type="submit"
          className={cn(inkButton, smallButton)}
        >
          Add server
        </McpAddFormPrimitive.Submit>
      </div>
    </McpAddFormPrimitive.Root>
  );
}

function CustomServers() {
  const { showForm, listRef, addTriggerRef, onListFocus, openForm, closeForm } =
    useCustomServersSection();
  return (
    <section aria-label="Custom servers" className="flex flex-col gap-2">
      <span className="text-muted-foreground text-xs">Custom servers</span>
      <div
        ref={listRef}
        className="flex flex-col gap-2"
        onFocus={(event) => onListFocus(event.currentTarget, event.target)}
      >
        <McpManagerPrimitive.CustomServers>
          {() => <ServerCard />}
        </McpManagerPrimitive.CustomServers>
      </div>
      {showForm ? (
        <AddServerForm onClose={closeForm} />
      ) : (
        <McpManagerPrimitive.AddCustomTrigger
          ref={addTriggerRef}
          onClick={openForm}
          className={cn(
            fieldInteractive,
            "focus-visible:ring-foreground/20 flex h-9 items-center gap-2 self-start rounded-lg px-3 text-xs outline-none focus-visible:ring-1",
          )}
        >
          <PlusIcon aria-hidden className="size-3.5" />
          Add server
        </McpManagerPrimitive.AddCustomTrigger>
      )}
    </section>
  );
}

const subscribe = () => () => {};

export function ElementsMcpConfigStateDemo() {
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  return isClient ? (
    <McpConfigState />
  ) : (
    <div aria-hidden className="h-[340px] w-full max-w-xl" />
  );
}

function McpConfigState() {
  const runtime = useLocalRuntime(model);
  const config = AuiConfig({
    mcp: McpManagerResource({
      connectors: CONNECTORS,
      storage: McpMemoryStorage(),
      autoConnect: false,
    }),
  });

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <McpManagerPrimitive.Root className="flex w-full max-w-xl flex-col gap-4">
        <section aria-label="Connectors" className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs">Connectors</span>
          <McpManagerPrimitive.Connectors>
            {() => <ServerCard />}
          </McpManagerPrimitive.Connectors>
          <p className="text-muted-foreground text-xs">
            Connect reaches for a server on localhost:8787 and reports an error
            when none is running.
          </p>
        </section>
        <CustomServers />
        <section aria-label="Status labels" className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs">
            Every state, with its label and badge variant
          </span>
          <ul className="flex flex-wrap gap-1.5">
            {STATES.map((state) => (
              <li key={state} className="flex items-center gap-1">
                <StatusBadge state={state} />
                <span className={cn(mono, "text-muted-foreground")}>
                  {STATUS_VARIANT[state]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </McpManagerPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}
