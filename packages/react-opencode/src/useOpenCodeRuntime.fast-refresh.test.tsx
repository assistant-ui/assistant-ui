// @vitest-environment jsdom

import { Activity, act, version } from "react";
import { createRefreshRenderer } from "@assistant-ui/x-react18/testing";
import { afterAll, afterEach, expect, it, vi } from "vitest";
import type { OpencodeClient } from "@opencode-ai/sdk/v2/client";

const { fiberRoots, scheduleRefresh } = await vi.hoisted(async () => {
  const { installFastRefresh } =
    await import("@assistant-ui/x-react18/testing");
  return installFastRefresh(vi);
});
const { createRoot } = await import("react-dom/client");
const { render, cleanup } = createRefreshRenderer(createRoot, act);

const mocks = vi.hoisted(() => ({
  adapters: [] as unknown[],
  reloads: 0,
  controllers: [] as Array<{
    client: unknown;
    load: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
  }>,
  sources: [] as Array<{
    subscribe: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
  }>,
  state: undefined as unknown,
}));

vi.mock("@assistant-ui/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/react")>()),
  useAui: () => ({ threadListItem: { initialize: vi.fn() } }),
  useAuiState: (selector: (state: unknown) => unknown) =>
    selector({
      threadListItem: { remoteId: "session-1" },
      threads: { isLoading: false },
    }),
  useCloudThreadListAdapter: () => ({}),
  useExternalStoreRuntime: () => ({}),
  useRemoteThreadListRuntime: (options: {
    adapter: unknown;
    runtimeHook: () => unknown;
  }) => {
    if (mocks.adapters.at(-1) !== options.adapter) mocks.reloads++;
    mocks.adapters.push(options.adapter);
    return options.runtimeHook();
  },
}));

vi.mock("./useOpenCodeControllerState", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./useOpenCodeControllerState")>()),
  useOpenCodeControllerState: () => mocks.state,
}));

vi.mock("./OpenCodeEventSource", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./OpenCodeEventSource")>()),
  OpenCodeEventSource: class {
    dispose = vi.fn();
    subscribe = vi.fn(() => () => {});
    constructor() {
      mocks.sources.push(this);
    }
  },
}));

vi.mock("./OpenCodeThreadController", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./OpenCodeThreadController")>()),
  OpenCodeThreadController: class {
    client: unknown;
    dispose = vi.fn();
    load = vi.fn().mockResolvedValue(undefined);
    constructor(client: unknown, getSource: () => { subscribe: () => void }) {
      this.client = client;
      getSource().subscribe();
      mocks.controllers.push(this);
    }
  },
}));

import { EMPTY_OPENCODE_THREAD_STATE } from "./openCodeThreadState";
import { useOpenCodeRuntime } from "./useOpenCodeRuntime";

const onReact18 = version.startsWith("18.");

mocks.state = EMPTY_OPENCODE_THREAD_STATE;

const refresh = async (Before: unknown, After: unknown) => {
  await scheduleRefresh(Before, After, act);
  await act(async () => {});
};

afterEach(() => {
  cleanup();
  mocks.adapters.length = 0;
  mocks.controllers.length = 0;
  mocks.sources.length = 0;
  mocks.reloads = 0;
  fiberRoots.clear();
});
afterAll(() => vi.unstubAllGlobals());

it("keeps the client, registry, thread list, and event source through Fast Refresh", async () => {
  const Before = () => {
    useOpenCodeRuntime({ baseUrl: "http://localhost:4096" });
    return null;
  };
  const After = () => {
    useOpenCodeRuntime({ baseUrl: "http://localhost:4096" });
    return null;
  };
  const view = render(<Before />);
  const client = mocks.controllers[0]!.client;
  const controller = mocks.controllers[0]!;
  expect(controller.load).toHaveBeenCalledOnce();
  const source = mocks.sources[0]!;
  const adapter = mocks.adapters[0];

  await refresh(Before, After);

  expect(mocks.controllers).toHaveLength(1);
  expect(mocks.controllers[0]!.client).toBe(client);
  expect(mocks.sources).toHaveLength(1);
  expect(source.subscribe).toHaveBeenCalledOnce();
  expect(mocks.adapters.at(-1)).toBe(adapter);
  expect(mocks.reloads).toBe(1);
  expect(controller.dispose).not.toHaveBeenCalled();
  expect(controller.load).toHaveBeenCalledOnce();
  expect(source.dispose).not.toHaveBeenCalled();

  view.unmount();
  await act(async () => {});
  expect(controller.dispose).toHaveBeenCalledOnce();
  expect(source.dispose).toHaveBeenCalledOnce();
});

it("replaces the client, registry, and thread list when baseUrl changes", async () => {
  const App = ({ baseUrl }: { baseUrl: string }) => {
    useOpenCodeRuntime({ baseUrl });
    return null;
  };
  const view = render(<App baseUrl="http://localhost:4096" />);
  const oldController = mocks.controllers[0]!;
  const oldSource = mocks.sources[0]!;
  const oldAdapter = mocks.adapters.at(-1);

  view.rerender(<App baseUrl="http://localhost:4097" />);
  await act(async () => {});

  expect(mocks.controllers[1]!.client).not.toBe(oldController.client);
  expect(mocks.controllers[1]!.load).toHaveBeenCalledOnce();
  expect(mocks.adapters.at(-1)).not.toBe(oldAdapter);
  expect(mocks.reloads).toBe(2);
  expect(oldController.dispose).toHaveBeenCalledOnce();
  expect(oldSource.dispose).toHaveBeenCalledOnce();
});

// Activity is React 19 only.
it.skipIf(onReact18)(
  "replaces the registry when the explicit client changes and disposes on Activity hide",
  async () => {
    const clientA = {} as OpencodeClient;
    const clientB = {} as OpencodeClient;
    const App = ({
      client,
      mode,
    }: {
      client: OpencodeClient;
      mode: "visible" | "hidden";
    }) => (
      <Activity mode={mode}>
        <Host client={client} />
      </Activity>
    );
    const Host = ({ client }: { client: OpencodeClient }) => {
      useOpenCodeRuntime({ client });
      return null;
    };
    const view = render(<App client={clientA} mode="visible" />);
    const oldController = mocks.controllers[0]!;

    view.rerender(<App client={clientB} mode="visible" />);
    await act(async () => {});
    expect(mocks.controllers[1]!.client).toBe(clientB);
    expect(oldController.dispose).toHaveBeenCalledOnce();

    view.rerender(<App client={clientB} mode="hidden" />);
    await act(async () => {});
    expect(mocks.controllers[1]!.dispose).toHaveBeenCalledOnce();
  },
);
