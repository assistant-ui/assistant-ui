// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { act, memo } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ThreadMessageLike } from "@assistant-ui/core";
import {
  AssistantRuntimeProvider,
  MessagePrimitiveParts,
  ThreadPrimitiveMessages,
  Tools,
  useExternalStoreRuntime,
  type McpAppResolver,
} from "@assistant-ui/core/react";
import { AuiConfig } from "@assistant-ui/store";
import { resource } from "@assistant-ui/tap";
import type { SandboxHostProps } from "../sandbox-host/SandboxHost";
import { MCP_APP_MIME_TYPE, type McpAppsHost } from "./types";
import { McpAppRenderer } from "./McpAppRenderer";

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

function Harness({
  host,
  resolveApp,
}: {
  host: McpAppsHost;
  resolveApp?: McpAppResolver;
}) {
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
          mcpApp: McpAppRenderer({ host: Host({ host }), resolveApp }),
        }),
      })}
    >
      <ThreadPrimitiveMessages components={{ Message }} />
    </AssistantRuntimeProvider>
  );
}

describe("host-resolved MCP Apps integration", () => {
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
    expect(view.getByText("Ordinary fallback")).toBeTruthy();
    expect(view.getByText("Model summary")).toBeTruthy();
    expect(host.loadResource).not.toHaveBeenCalled();

    view.rerender(
      <Harness
        host={host}
        resolveApp={({ toolCallId }) =>
          toolCallId === "call-1" ? { app, result: undefined } : undefined
        }
      />,
    );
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

      view.rerender(
        <Harness
          host={host}
          resolveApp={({ toolCallId }) =>
            toolCallId === "call-1" ? { app, result } : undefined
          }
        />,
      );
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
});
