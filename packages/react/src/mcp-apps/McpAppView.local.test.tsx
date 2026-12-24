// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { SafeContentFrame } from "safe-content-frame";
import {
  AssistantRuntimeProvider,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import type { ThreadMessageLike } from "@assistant-ui/core";
import { McpAppView, type McpAppViewProps } from "./McpAppRenderer";
import { MCP_APP_MIME_TYPE, type McpAppsHost } from "./types";

const host: McpAppsHost = {
  loadResource: async ({ uri }) => ({
    uri,
    mimeType: MCP_APP_MIME_TYPE,
    html: "<p>Chart</p>",
  }),
  callTool: vi.fn(async () => ({ content: [] })),
  readResource: vi.fn(),
  listResources: vi.fn(),
};

const app = { resourceUri: "ui://example/chart", serverId: "sales" };

function Chart({
  host: currentHost = host,
  ...props
}: Partial<McpAppViewProps>) {
  const runtime = useExternalStoreRuntime<ThreadMessageLike>({
    messages: [],
    convertMessage: (message) => message,
    onNew: async () => {},
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <McpAppView host={currentHost} app={app} {...props} />
    </AssistantRuntimeProvider>
  );
}

function send(source: Window, data: object, origin = "null") {
  window.dispatchEvent(
    new MessageEvent("message", {
      source,
      origin,
      data: { jsonrpc: "2.0", ...data },
    }),
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("uses the prepared document and keeps the MCP bridge scoped to its opaque frame", async () => {
  const dispose = vi.fn();
  const create = vi.fn(async (_html: string, _signal: AbortSignal) => ({
    url: "app-guest://chart/1",
    dispose,
  }));
  const sandbox = () => ({
    unsafeCreateLocalDocument: (html: string, signal: AbortSignal) =>
      create(html, signal),
  });
  const handlers = { allowedTools: ["query"] };
  const view = render(
    <Chart sandbox={sandbox()} input={{ year: 2026 }} handlers={handlers} />,
  );
  await act(async () => {});
  expect(create).toHaveBeenCalledOnce();
  const [html, signal] = create.mock.calls[0]!;
  expect(html).toContain("Content-Security-Policy");
  expect(html).toContain("<p>Chart</p>");
  const iframe = view.container.querySelector("iframe")!;
  expect(iframe.src).toBe("app-guest://chart/1");
  expect(iframe.getAttribute("sandbox")).toBe("allow-scripts");
  const guest = iframe.contentWindow!;
  const post = vi.spyOn(guest, "postMessage").mockImplementation(() => {});
  const request = { id: 1, method: "tools/call", params: { name: "query" } };
  send(window, request);
  send(guest, request, "https://other.example");
  expect(host.callTool).not.toHaveBeenCalled();
  send(guest, { id: 2, method: "ui/initialize", params: {} });
  expect(post).toHaveBeenCalledWith(
    expect.objectContaining({ id: 2, result: expect.any(Object) }),
    "*",
    [],
  );
  send(guest, { method: "ui/notifications/initialized" });
  expect(post).toHaveBeenCalledWith(
    expect.objectContaining({
      method: "ui/notifications/tool-input",
      params: { arguments: { year: 2026 } },
    }),
    "*",
    [],
  );
  send(guest, { ...request, params: { name: "other" } });
  expect(host.callTool).not.toHaveBeenCalled();
  send(guest, request);
  expect(host.callTool).toHaveBeenCalledWith(
    expect.objectContaining({ name: "query", serverId: "sales" }),
  );
  view.rerender(
    <Chart sandbox={sandbox()} output={{ total: 7 }} handlers={handlers} />,
  );
  await act(async () => {});
  expect(view.container.querySelector("iframe")).toBe(iframe);
  expect(create).toHaveBeenCalledOnce();
  expect(post).toHaveBeenCalledWith(
    expect.objectContaining({ method: "ui/notifications/tool-result" }),
    "*",
    [],
  );
  view.rerender(<Chart app={undefined} sandbox={sandbox()} />);
  expect(signal.aborted).toBe(true);
  expect(dispose).toHaveBeenCalledOnce();
  send(guest, request);
  expect(host.callTool).toHaveBeenCalledOnce();
});

it("releases a document that arrives after resource replacement", async () => {
  const stale = vi.fn();
  const active = vi.fn();
  let resolve!: (doc: { url: string; dispose: typeof stale }) => void;
  const create = vi
    .fn(async (_html: string, _signal: AbortSignal) => ({
      url: "app-guest://chart/2",
      dispose: active,
    }))
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
  const sandbox = { unsafeCreateLocalDocument: create };
  const view = render(<Chart sandbox={sandbox} />);
  await act(async () => {});
  view.rerender(
    <Chart app={{ resourceUri: "ui://example/other" }} sandbox={sandbox} />,
  );
  await act(async () => {});
  expect(create).toHaveBeenCalledTimes(2);
  expect(create.mock.calls[0]![1].aborted).toBe(true);
  await act(async () =>
    resolve({ url: "app-guest://chart/1", dispose: stale }),
  );
  expect(stale).toHaveBeenCalledOnce();
  expect(active).not.toHaveBeenCalled();
  expect(view.container.querySelector("iframe")?.src).toBe(
    "app-guest://chart/2",
  );
  view.unmount();
  expect(active).toHaveBeenCalledOnce();
});

it("rejects mixed shim settings before asking for a local document", async () => {
  const onError = vi.fn();
  const create = vi.fn();
  const view = render(
    <Chart
      sandbox={{
        unsafeCreateLocalDocument: create,
        sandbox: ["allow-same-origin"],
      }}
      handlers={{ onError }}
    />,
  );
  await act(async () => {});
  expect(onError).toHaveBeenCalledWith(expect.any(TypeError));
  expect(create).not.toHaveBeenCalled();
  expect(view.container.querySelector("iframe")).toBeNull();
});

it.each([
  "https://example.com/",
  "file:///index.html",
  "data:text/html,hello",
  "vbscript://example.test/",
  "guest://user@host/page",
  "relative",
])("releases rejected document URL %s", async (url) => {
  const dispose = vi.fn();
  const onError = vi.fn();
  const view = render(
    <Chart
      sandbox={{ unsafeCreateLocalDocument: async () => ({ url, dispose }) }}
      handlers={{ onError }}
    />,
  );
  await act(async () => {});
  expect(view.container.querySelector("iframe")).toBeNull();
  expect(onError).toHaveBeenCalledWith(expect.any(TypeError));
  view.unmount();
  expect(dispose).toHaveBeenCalledOnce();
});

it("keeps the authorized guest after the initial blank document loads", async () => {
  const loads: string[] = [];
  const record = (event: Event) => {
    if (event.target instanceof HTMLIFrameElement)
      loads.push(event.target.getAttribute("src") ?? "about:blank");
  };
  document.addEventListener("load", record, true);
  onTestFinished(() => document.removeEventListener("load", record, true));
  const dispose = vi.fn();
  const view = render(
    <Chart
      sandbox={{
        unsafeCreateLocalDocument: async () => ({
          url: "app-guest://chart/1",
          dispose,
        }),
      }}
    />,
  );
  await act(async () => {});
  const frame = view.container.querySelector("iframe")!;
  act(() => {
    send(frame.contentWindow!, { method: "ui/notifications/initialized" });
    frame.dispatchEvent(new Event("load"));
  });
  expect(loads).toEqual(["about:blank", "app-guest://chart/1"]);
  expect(dispose).not.toHaveBeenCalled();
  expect(frame.isConnected).toBe(true);
});

it.each(["error", "navigation", "timeout"])(
  "disconnects the guest after %s",
  async (failure) => {
    vi.useFakeTimers();
    const dispose = vi.fn();
    const onError = vi.fn();
    const view = render(
      <Chart
        sandbox={{
          unsafeCreateLocalDocument: async () => ({
            url: "app-guest://chart/1",
            dispose,
          }),
        }}
        handlers={{ onError }}
        input={{ year: 2026 }}
        errorFallback="Widget unavailable"
      />,
    );
    await act(async () => {});
    const frame = view.container.querySelector("iframe")!;
    const source = frame.contentWindow!;
    const post = vi.spyOn(source, "postMessage").mockImplementation(() => {});
    act(() => {
      if (failure === "navigation") {
        frame.dispatchEvent(new Event("load"));
        expect(dispose).not.toHaveBeenCalled();
        frame.dispatchEvent(new Event("load"));
      } else if (failure === "error") {
        frame.dispatchEvent(new Event("error"));
      } else {
        vi.advanceTimersByTime(10_000);
      }
    });
    expect(post).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledOnce();
    expect(frame.isConnected).toBe(false);
    expect(view.container.textContent).toBe("Widget unavailable");
    send(source, { id: 1, method: "tools/call", params: { name: "query" } });
    expect(host.callTool).not.toHaveBeenCalled();
    view.unmount();
    expect(dispose).toHaveBeenCalledOnce();
  },
);

it.each(["unmount", "timeout"])(
  "aborts an unfinished factory on %s and disposes its late result",
  async (reason) => {
    vi.useFakeTimers();
    const onError = vi.fn();
    const dispose = vi.fn();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const create = vi.fn(async (_html: string, _signal: AbortSignal) => {
      await pending;
      return { url: "app-guest://chart/1", dispose };
    });
    const view = render(
      <Chart
        sandbox={{ unsafeCreateLocalDocument: create }}
        handlers={{ onError }}
      />,
    );
    await act(async () => {});
    if (reason === "unmount") view.unmount();
    else
      act(() => {
        vi.advanceTimersByTime(10_000);
      });
    expect(onError).toHaveBeenCalledTimes(reason === "timeout" ? 1 : 0);
    expect(create.mock.calls[0]![1].aborted).toBe(true);
    await act(async () => finish());
    expect(dispose).toHaveBeenCalledOnce();
  },
);

it.each(["local", "shim"])(
  "handles %s startup failure with the expected fallback policy",
  async (mode) => {
    const onError = vi.fn();
    const sandbox =
      mode === "local"
        ? {
            unsafeCreateLocalDocument: async () => {
              throw new Error("Unavailable");
            },
          }
        : { unsafeShimDomain: "https://invalid.example" };
    const view = render(
      <Chart
        sandbox={sandbox}
        handlers={{ onError }}
        errorFallback={(error) => <p>{error.message}</p>}
      />,
    );
    await act(async () => {});
    expect(onError).toHaveBeenCalledOnce();
    expect(view.container.textContent).toBe(
      mode === "local" ? "Unavailable" : "",
    );
    expect(view.container.querySelector("iframe")).toBeNull();
  },
);

it("reports a load failure without replacing the mounted shim", async () => {
  const iframe = document.createElement("iframe");
  const dispose = vi.fn(() => iframe.remove());
  let rejectLoad!: (error: Error) => void;
  const loading = new Promise<void>((_, reject) => {
    rejectLoad = reject;
  });
  const renderHtml = vi
    .spyOn(SafeContentFrame.prototype, "renderHtml")
    .mockImplementationOnce(async (_, container) => {
      container.appendChild(iframe);
      return {
        iframe,
        origin: "https://frame.example",
        sendMessage: vi.fn(),
        fullyLoadedPromiseWithTimeout: () => loading,
        dispose,
      };
    });
  onTestFinished(() => {
    renderHtml.mockRestore();
  });

  const onError = vi.fn();
  const view = render(
    <Chart handlers={{ onError }} errorFallback="Widget unavailable" />,
  );
  await act(async () => {});
  expect(iframe.isConnected).toBe(true);
  const error = Object.assign(new Error("Unavailable"), {
    code: "shim-unavailable",
  });
  await act(async () => rejectLoad(error));
  expect(onError).toHaveBeenCalledWith(error);
  expect(view.container.querySelector("iframe")).toBe(iframe);
  expect(view.container.textContent).toBe("");
  expect(dispose).not.toHaveBeenCalled();
  view.unmount();
  expect(dispose).toHaveBeenCalledOnce();
});

it("recovers from a failed shim when the host switches to local documents", async () => {
  const view = render(
    <Chart
      sandbox={{ unsafeShimDomain: "invalid.example/" }}
      fallback="Widget unavailable"
    />,
  );
  await act(async () => {});
  expect(view.container.textContent).toBe("");
  view.rerender(
    <Chart
      sandbox={{
        unsafeCreateLocalDocument: async () => ({
          url: "app-guest://chart/1",
          dispose: vi.fn(),
        }),
      }}
    />,
  );
  await act(async () => {});
  expect(view.container.querySelector("iframe")?.src).toBe(
    "app-guest://chart/1",
  );
});

it("replaces the guest when the host changes at the same resource URI", async () => {
  const dispose = vi.fn();
  const nextHost = { ...host, callTool: vi.fn() };
  const create = vi
    .fn(async () => ({ url: "app-guest://chart/new", dispose }))
    .mockResolvedValueOnce({ url: "app-guest://chart/old", dispose });
  const sandbox = { unsafeCreateLocalDocument: create };
  const view = render(<Chart sandbox={sandbox} />);
  await act(async () => {});
  const first = view.container.querySelector("iframe")!.contentWindow!;

  view.rerender(<Chart host={nextHost} sandbox={sandbox} />);
  await act(async () => {});
  const frame = view.container.querySelector("iframe")!;
  expect(frame.src).toBe("app-guest://chart/new");
  expect(dispose).toHaveBeenCalledOnce();
  const request = { id: 1, method: "tools/call", params: { name: "query" } };
  send(first, request);
  expect(host.callTool).not.toHaveBeenCalled();
  expect(nextHost.callTool).not.toHaveBeenCalled();
  send(frame.contentWindow!, request);
  expect(nextHost.callTool).toHaveBeenCalledOnce();
});

it("revokes the old guest when the authorization scope changes for the same URI", async () => {
  const dispose = vi.fn();
  const chart = (id: string) => (
    <Chart
      key={id}
      sandbox={{
        unsafeCreateLocalDocument: async () => ({
          url: "app-guest://chart/" + id,
          dispose,
        }),
      }}
    />
  );
  const view = render(chart("one"));
  await act(async () => {});
  const first = view.container.querySelector("iframe")!.contentWindow!;
  const postToFirst = vi
    .spyOn(first, "postMessage")
    .mockImplementation(() => {});
  const request = { id: 1, method: "tools/call", params: { name: "query" } };
  let finish!: () => void;
  vi.mocked(host.callTool).mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  send(first, request);
  expect(host.callTool).toHaveBeenCalledOnce();

  view.rerender(chart("two"));
  await act(async () => {});
  const second = view.container.querySelector("iframe")!.contentWindow!;
  const postToSecond = vi
    .spyOn(second, "postMessage")
    .mockImplementation(() => {});
  expect(dispose).toHaveBeenCalledOnce();
  await act(async () => finish());
  expect(postToFirst).not.toHaveBeenCalled();
  expect(postToSecond).not.toHaveBeenCalled();

  send(first, request);
  expect(host.callTool).toHaveBeenCalledOnce();
  send(second, request);
  expect(host.callTool).toHaveBeenCalledTimes(2);
});
