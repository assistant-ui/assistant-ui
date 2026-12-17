// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { act, createContext, memo, useContext } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { McpAppMetadata, ThreadMessageLike } from "@assistant-ui/core";
import {
  AssistantRuntimeProvider,
  MessagePrimitiveParts,
  ThreadPrimitiveMessages,
  Tools,
  useExternalStoreRuntime,
  type ToolCallMessagePartProps,
} from "@assistant-ui/core/react";
import { AuiConfig } from "@assistant-ui/store";
import { resource } from "@assistant-ui/tap";
import type { SandboxHostProps } from "../sandbox-host/SandboxHost";
import { MCP_APP_MIME_TYPE, type McpAppsHost } from "./types";
import { McpAppRenderer, McpAppView } from "./McpAppRenderer";

const { sandboxHostMock } = vi.hoisted(() => ({
  sandboxHostMock: vi.fn(),
}));

// Keep the runtime, routing, renderer, frame and JSON-RPC bridge real.
// Replace only the browser sandbox boundary, which needs a real browser.
vi.mock("../sandbox-host/SandboxHost", () => ({
  SandboxHost: sandboxHostMock,
}));

const useHost = ({ host }: { host: McpAppsHost }) => host;
const Host = resource(useHost);

const messages: ThreadMessageLike[] = [
  {
    id: "message",
    role: "assistant",
    content: [
      {
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "chart",
        args: { query: "sales" },
        result: "Model summary",
        mcp: { app: { resourceUri: "ui://charts/sales", serverId: "charts" } },
      },
    ],
  },
];

const Message = memo(function Message() {
  return (
    <MessagePrimitiveParts>
      {({ part }) =>
        part.type === "tool-call" ? (
          <>
            {part.toolUI ?? <span>Ordinary fallback</span>}
            <span>{String(part.result)}</span>
          </>
        ) : null
      }
    </MessagePrimitiveParts>
  );
});

function Harness({ host, output }: { host: McpAppsHost; output?: unknown }) {
  const runtime = useExternalStoreRuntime({
    messages,
    convertMessage: (message) => message,
    onNew: async () => {},
  });
  return (
    <AssistantRuntimeProvider
      runtime={runtime}
      config={AuiConfig({
        tools: Tools({
          mcpApp: McpAppRenderer({
            host: Host({ host }),
            forPart: () => ({ output }),
          }),
        }),
      })}
    >
      <ThreadPrimitiveMessages components={{ Message }} />
    </AssistantRuntimeProvider>
  );
}

const hostMessages: ThreadMessageLike[] = [
  {
    id: "host-message",
    role: "assistant",
    content: [
      {
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "chart",
        args: { query: "sales" },
        result: "Model summary",
      },
    ],
  },
];

type HostWidgetState = {
  host: McpAppsHost;
  app?: McpAppMetadata | undefined;
  output?: unknown;
};

const HostWidgetContext = createContext<HostWidgetState | null>(null);

function ToolFallback(part: ToolCallMessagePartProps) {
  const state = useContext(HostWidgetContext);
  if (!state || part.toolCallId !== "call-1") return null;
  return (
    <>
      <McpAppView
        host={state.host}
        app={state.app}
        input={part.args}
        output={state.output}
        fallback={<span>Ordinary fallback</span>}
      />
      <span>{String(part.result)}</span>
    </>
  );
}

const HostMessage = memo(function HostMessage() {
  return (
    <MessagePrimitiveParts components={{ tools: { Fallback: ToolFallback } }} />
  );
});

function HostHarness(state: HostWidgetState) {
  const runtime = useExternalStoreRuntime({
    messages: hostMessages,
    convertMessage: (message) => message,
    onNew: async () => {},
  });
  return (
    <HostWidgetContext.Provider value={state}>
      <AssistantRuntimeProvider runtime={runtime}>
        <ThreadPrimitiveMessages components={{ Message: HostMessage }} />
      </AssistantRuntimeProvider>
    </HostWidgetContext.Provider>
  );
}

describe("MCP Apps widget output integration", () => {
  afterEach(() => {
    cleanup();
    sandboxHostMock.mockReset();
  });

  it("delivers late widget output through the bridge without changing the transcript", async () => {
    sandboxHostMock.mockReturnValue(null);
    const host: McpAppsHost = {
      loadResource: vi.fn(async ({ uri }) => ({
        uri,
        mimeType: MCP_APP_MIME_TYPE,
        html: "<div>Chart widget</div>",
      })),
      callTool: vi.fn(),
      readResource: vi.fn(),
      listResources: vi.fn(),
    };
    const app = { resourceUri: "ui://charts/sales", serverId: "charts" };
    const result = { structuredContent: { count: 3 } };
    const view = render(<Harness host={host} />);
    expect(view.getByText("Model summary")).toBeTruthy();
    await waitFor(() => expect(sandboxHostMock).toHaveBeenCalled());
    expect(view.queryByText("Ordinary fallback")).toBeNull();
    expect(host.loadResource).toHaveBeenCalledWith({
      uri: app.resourceUri,
      serverId: app.serverId,
    });

    const props = sandboxHostMock.mock.lastCall?.[0] as SandboxHostProps;
    expect(props.content.html).toContain("Chart widget");
    const sendMessage = vi.fn();
    const bridge = props.createBridge(
      {
        iframe: document.createElement("iframe"),
        origin: "https://widget.example",
        sendMessage,
      },
      { setHeight: vi.fn() },
    );
    const outputNotifications = () =>
      sendMessage.mock.calls
        .map(([message]) => message)
        .filter((message) => message.method === "ui/notifications/tool-result");

    try {
      act(() => {
        bridge.onMessage(
          new MessageEvent("message", {
            data: {
              jsonrpc: "2.0",
              method: "ui/notifications/initialized",
            },
          }),
        );
      });
      expect(outputNotifications()).toEqual([]);

      view.rerender(<Harness host={host} output={result} />);
      await waitFor(() =>
        expect(outputNotifications()).toEqual([
          {
            jsonrpc: "2.0",
            method: "ui/notifications/tool-result",
            params: result,
          },
        ]),
      );
      expect(host.loadResource).toHaveBeenCalledOnce();
      expect(view.getByText("Model summary")).toBeTruthy();
      expect(view.queryByText("Ordinary fallback")).toBeNull();
    } finally {
      bridge.dispose();
    }
  });

  it("renders a closed-runtime tool fallback through the real MCP Apps bridge", async () => {
    sandboxHostMock.mockReturnValue(null);
    const host: McpAppsHost = {
      loadResource: vi.fn(async ({ uri }) => ({
        uri,
        mimeType: MCP_APP_MIME_TYPE,
        html: "<div>Host widget</div>",
      })),
      callTool: vi.fn(),
      readResource: vi.fn(),
      listResources: vi.fn(),
    };
    const app = { resourceUri: "ui://charts/sales", serverId: "charts" };
    const result = { structuredContent: { count: 3 } };
    const view = render(<HostHarness host={host} />);
    expect(view.getByText("Ordinary fallback")).toBeTruthy();
    expect(view.getByText("Model summary")).toBeTruthy();
    expect(host.loadResource).not.toHaveBeenCalled();

    view.rerender(<HostHarness host={host} app={app} />);
    await waitFor(() => expect(sandboxHostMock).toHaveBeenCalled());
    expect(view.queryByText("Ordinary fallback")).toBeNull();
    expect(host.loadResource).toHaveBeenCalledWith({
      uri: app.resourceUri,
      serverId: app.serverId,
    });

    const props = sandboxHostMock.mock.lastCall?.[0] as SandboxHostProps;
    expect(props.content.html).toContain("Host widget");
    const sendMessage = vi.fn();
    const bridge = props.createBridge(
      {
        iframe: document.createElement("iframe"),
        origin: "https://widget.example",
        sendMessage,
      },
      { setHeight: vi.fn() },
    );
    const outputNotifications = () =>
      sendMessage.mock.calls
        .map(([message]) => message)
        .filter((message) => message.method === "ui/notifications/tool-result");

    try {
      act(() => {
        bridge.onMessage(
          new MessageEvent("message", {
            data: {
              jsonrpc: "2.0",
              method: "ui/notifications/initialized",
            },
          }),
        );
      });
      expect(outputNotifications()).toEqual([]);
      view.rerender(<HostHarness host={host} app={app} output={result} />);
      await waitFor(() =>
        expect(outputNotifications()).toEqual([
          {
            jsonrpc: "2.0",
            method: "ui/notifications/tool-result",
            params: result,
          },
        ]),
      );
      expect(host.loadResource).toHaveBeenCalledOnce();
      expect(view.getByText("Model summary")).toBeTruthy();

      view.rerender(<HostHarness host={host} />);
      expect(view.getByText("Ordinary fallback")).toBeTruthy();
      expect(view.getByText("Model summary")).toBeTruthy();
    } finally {
      bridge.dispose();
    }
  });
});
