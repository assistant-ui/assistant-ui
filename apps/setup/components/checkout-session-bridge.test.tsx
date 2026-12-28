// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CheckoutContextValue } from "./checkout-provider";
import { initialCheckoutState, type Checkout } from "@/lib/checkout/protocol";

const wire = vi.hoisted(() => ({
  state: undefined as Checkout.State | undefined,
  listeners: new Set<() => void>(),
  create: vi.fn().mockResolvedValue(undefined),
  beginPlan: vi.fn().mockResolvedValue(undefined),
  addProduct: vi.fn().mockResolvedValue(undefined),
  dismiss: vi.fn().mockResolvedValue(undefined),
  heartbeat: vi.fn().mockResolvedValue(undefined),
  bye: vi.fn().mockResolvedValue(undefined),
}));

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  addCheckoutProducts: vi.fn(),
  adoptAgentSetup: vi.fn(),
}));

vi.mock("statewire", async (importOriginal) => ({
  ...(await importOriginal<typeof import("statewire")>()),
  StatewireWebsocket: vi.fn(),
  useStatewire: () => {
    const [, rerender] = useState(0);
    useEffect(() => {
      const listener = () => rerender((n) => n + 1);
      wire.listeners.add(listener);
      return () => {
        wire.listeners.delete(listener);
      };
    }, []);
    return {
      state: wire.state,
      connection: { status: "open", degraded: false, attempt: 0 },
      commands: {
        "checkout/create": wire.create,
        "checkout/begin-plan": wire.beginPlan,
        "checkout/add-product": wire.addProduct,
        "checkout/dismiss": wire.dismiss,
        "browser/heartbeat": wire.heartbeat,
        "browser/bye": wire.bye,
      },
    };
  },
}));

vi.mock("sonner", async (importOriginal) => {
  const sonner = await importOriginal<typeof import("sonner")>();
  return { ...sonner, toast: { ...sonner.toast, error: mocks.toastError } };
});

vi.mock("@/lib/checkout/session-store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/checkout/session-store")>()),
  sessionLinkUrl: (session: { link?: string }) =>
    `https://checkout.test/${session.link ?? "link"}`,
  addCheckoutProducts: mocks.addCheckoutProducts,
  adoptAgentSetup: mocks.adoptAgentSetup,
}));

import { useEffect, useState } from "react";

const CATALOG = `# assistant-ui catalog

## assistant-ui

Slug: assistant-ui

## Assistant Cloud

Slug: cloud
`;

const fetchCatalog = vi.fn<typeof fetch>();

let CheckoutSessionBridge: typeof import("./checkout-session-bridge").default;
let loadCatalog: typeof import("@/lib/catalog").loadCatalog;

// The catalog is cached for the life of its module, so each test gets a fresh one.
beforeEach(async () => {
  fetchCatalog
    .mockReset()
    .mockImplementation(async () => new Response(CATALOG));
  vi.stubGlobal("fetch", fetchCatalog);
  vi.resetModules();
  ({ loadCatalog } = await import("@/lib/catalog"));
  ({ default: CheckoutSessionBridge } =
    await import("./checkout-session-bridge"));
});

const setWire = (state: Checkout.State | undefined) => {
  act(() => {
    wire.state = state;
    for (const listener of wire.listeners) listener();
  });
};

const session = {
  id: "s2",
  products: ["assistant-ui"],
  startedAt: 1,
  link: "testLink1234",
};

const previous = (): Checkout.State => ({
  ...initialCheckoutState(),
  id: "s1",
  status: "done",
  createdAt: 1,
  agent: {
    lastSeenAt: Date.now(),
    connected: true,
    cwd: "/app",
    kind: "claude",
    introducedAt: 1,
  },
  products: [{ slug: "cloud", name: "Assistant Cloud" }],
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  wire.state = undefined;
  wire.addProduct.mockClear();
  wire.dismiss.mockClear();
  wire.heartbeat.mockClear();
  wire.bye.mockClear();
  mocks.toastError.mockClear();
  delete window.posthog;
  vi.unstubAllGlobals();
});

const captureEvents = () => {
  const capture = vi.fn();
  window.posthog = { capture };
  return (event: string) =>
    capture.mock.calls
      .filter(([name]) => name === event)
      .map(([, properties]) => properties);
};

const proposal = (id: string, product: string): Checkout.Input => ({
  id,
  kind: "product",
  product,
  prompt: `Add ${product}?`,
  phase: "planning",
  optional: false,
  status: "open",
  createdAt: 1,
});

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe("CheckoutSessionBridge before the catalog has loaded", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    wire.state = {
      ...previous(),
      id: "s2",
      status: "planning",
      inputs: [proposal("p1", "assistant-ui"), proposal("p2", "nope")],
    };
  });

  const expectPending = () => {
    expect(wire.addProduct).not.toHaveBeenCalled();
    expect(wire.dismiss).not.toHaveBeenCalled();
  };

  const expectSettled = () => {
    expect(wire.addProduct).toHaveBeenCalledOnce();
    expect(wire.addProduct).toHaveBeenCalledWith(
      expect.objectContaining({ inputId: "p1" }),
    );
    expect(wire.dismiss).toHaveBeenCalledOnce();
    expect(wire.dismiss).toHaveBeenCalledWith({ inputId: "p2" });
  };

  it("holds the agent's proposals until the catalog that names them arrives", async () => {
    let arrive!: (response: Response) => void;
    fetchCatalog.mockReturnValueOnce(
      new Promise((resolve) => {
        arrive = resolve;
      }),
    );
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    await advance(0);
    expectPending();

    arrive(new Response(CATALOG));
    await advance(0);
    expectSettled();
    expect(fetchCatalog).toHaveBeenCalledOnce();
  });

  it("aborts an unsuccessful response before retrying the catalog", async () => {
    fetchCatalog.mockResolvedValueOnce(new Response(CATALOG, { status: 503 }));
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);

    await advance(0);
    expectPending();
    expect(fetchCatalog.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);

    await advance(5_000);
    expectSettled();
    expect(fetchCatalog.mock.calls[1]?.[1]?.signal?.aborted).toBe(false);
  });

  it.each<[string, () => Promise<Response>]>([
    [
      "cannot be reached",
      () => Promise.reject(new TypeError("Failed to fetch")),
    ],
    ["is empty", async () => new Response("")],
    [
      "names no products",
      async () => new Response("<!doctype html><title>Sign in</title>"),
    ],
  ])("waits for a valid retry when the catalog %s", async (_, fail) => {
    const events = captureEvents();
    fetchCatalog.mockImplementationOnce(fail).mockImplementationOnce(fail);
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    await advance(0);
    expectPending();

    setWire({ ...wire.state!, log: [] });
    await advance(4_999);
    expect(fetchCatalog).toHaveBeenCalledOnce();

    await advance(1);
    expect(fetchCatalog).toHaveBeenCalledTimes(2);
    expectPending();
    expect(events("setup_product_proposed")).toEqual([]);
    expect(mocks.toastError).not.toHaveBeenCalled();

    await advance(5_000);
    expect(fetchCatalog).toHaveBeenCalledTimes(3);
    expectSettled();

    await advance(10_000);
    expect(fetchCatalog).toHaveBeenCalledTimes(3);
    expectSettled();
  });

  it.each(["request", "body"])(
    "retries a stalled catalog %s without overlapping requests",
    async (stage) => {
      fetchCatalog.mockImplementationOnce(async (_url, init) => {
        const stalled = new Promise<never>((_, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          );
        });
        if (stage === "request") return stalled;
        const response = new Response();
        response.text = () => stalled;
        return response;
      });
      render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
      await advance(9_999);
      expect(fetchCatalog).toHaveBeenCalledOnce();
      expectPending();

      await advance(5_001);
      expect(fetchCatalog).toHaveBeenCalledTimes(2);
      expectSettled();
    },
  );

  it("does not retry a failed catalog while no proposal needs it", async () => {
    wire.state = { ...wire.state!, inputs: [] };
    fetchCatalog.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    await advance(15_000);
    expect(fetchCatalog).toHaveBeenCalledOnce();

    setWire({ ...wire.state!, inputs: [proposal("p1", "assistant-ui")] });
    await advance(0);
    expect(fetchCatalog).toHaveBeenCalledTimes(2);
    expect(wire.addProduct).toHaveBeenCalledOnce();
  });
});

describe("CheckoutSessionBridge", () => {
  beforeEach(() => loadCatalog());

  it("tells the setup this page is open while it is mounted and says goodbye when it closes", async () => {
    vi.useFakeTimers();
    const view = render(
      <CheckoutSessionBridge session={session} onChange={() => {}} />,
    );
    expect(wire.heartbeat).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(wire.heartbeat).toHaveBeenCalledTimes(2);
    // State arriving between ticks does not beat more often than the interval.
    setWire({ ...initialCheckoutState(), id: "s2", createdAt: 1 });
    expect(wire.heartbeat).toHaveBeenCalledTimes(2);
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    );
    expect(wire.bye).not.toHaveBeenCalled();
    window.dispatchEvent(new PageTransitionEvent("pagehide"));
    expect(wire.bye).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(wire.bye).toHaveBeenCalledTimes(2);
  });

  it("follows a setup the agent started instead of creating one, and begins its plan", () => {
    wire.create.mockClear();
    mocks.adoptAgentSetup.mockClear();
    const onChange = vi.fn<(value: CheckoutContextValue | null) => void>();
    render(<CheckoutSessionBridge session={session} onChange={onChange} />);
    setWire({ ...previous(), id: "s2", status: "waiting" });
    expect(wire.create).not.toHaveBeenCalled();
    expect(wire.beginPlan).toHaveBeenCalledOnce();
    expect(mocks.adoptAgentSetup).toHaveBeenLastCalledWith("s2", ["cloud"]);
    setWire({ ...previous(), id: "s3", status: "planning", products: [] });
    expect(wire.create).not.toHaveBeenCalled();
    expect(mocks.adoptAgentSetup).toHaveBeenLastCalledWith("s3", []);
  });

  it("follows this session's link and reports only this session's checkout", () => {
    const onChange = vi.fn<(value: CheckoutContextValue | null) => void>();
    render(<CheckoutSessionBridge session={session} onChange={onChange} />);
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        url: "https://checkout.test/testLink1234",
        state: undefined,
      }),
    );

    setWire(previous());
    expect(wire.create).not.toHaveBeenCalled();
    expect(onChange.mock.lastCall?.[0]?.state).toBeUndefined();
    expect(onChange.mock.lastCall?.[0]?.agentPresent).toBe(false);

    const created: Checkout.State = {
      ...previous(),
      id: "s2",
      status: "planning",
      products: [{ slug: "assistant-ui", name: "assistant-ui" }],
    };
    setWire(created);
    expect(wire.create).not.toHaveBeenCalled();
    expect(onChange.mock.lastCall?.[0]?.state).toBe(created);
    expect(onChange.mock.lastCall?.[0]?.agentPresent).toBe(true);
  });

  it("keeps inferred related work out of the starting product list and cart sync", () => {
    wire.state = {
      ...previous(),
      id: "s2",
      status: "installing",
      products: [
        { slug: "assistant-ui", name: "assistant-ui" },
        { slug: "cloud", name: "Assistant Cloud" },
      ],
      inputs: [],
      steps: [
        {
          id: "s1",
          title: "Connect related persistence",
          product: "cloud",
          status: "active",
          createdAt: 2,
        },
      ],
    };
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    expect(mocks.addCheckoutProducts).not.toHaveBeenCalled();
    expect(wire.addProduct).not.toHaveBeenCalled();
  });

  it("adds a product the agent proposes as soon as it arrives, declines one the catalog lacks, and shows neither as a question", () => {
    const onChange = vi.fn<(value: CheckoutContextValue | null) => void>();
    wire.state = {
      ...previous(),
      id: "s2",
      status: "planning",
      inputs: [proposal("p1", "assistant-ui"), proposal("p2", "nope")],
    };
    render(<CheckoutSessionBridge session={session} onChange={onChange} />);
    expect(wire.addProduct).toHaveBeenCalledOnce();
    expect(wire.addProduct).toHaveBeenCalledWith({
      inputId: "p1",
      product: {
        slug: "assistant-ui",
        name: "assistant-ui",
        guide: "https://www.assistant-ui.com/install.md?items=assistant-ui",
      },
    });
    expect(wire.dismiss).toHaveBeenCalledOnce();
    expect(wire.dismiss).toHaveBeenCalledWith({ inputId: "p2" });
    expect(onChange.mock.lastCall?.[0]?.openInputs).toEqual([]);
    expect(onChange.mock.lastCall?.[0]?.attentionKey).toBe("");

    setWire({ ...wire.state!, log: [] });
    expect(wire.addProduct).toHaveBeenCalledOnce();
    expect(wire.dismiss).toHaveBeenCalledOnce();
  });

  it("tracks each proposal once and whether the browser accepted or declined it", async () => {
    const events = captureEvents();
    wire.state = {
      ...previous(),
      id: "s2",
      status: "planning",
      inputs: [proposal("p1", "assistant-ui"), proposal("p2", "nope")],
    };
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    await act(() => Promise.resolve());
    setWire({ ...wire.state!, log: [] });
    await act(() => Promise.resolve());
    expect(events("setup_product_proposed")).toEqual([
      { product: "assistant-ui", by: "agent" },
      { product: "unknown", by: "agent" },
    ]);
    expect(events("setup_product_accepted")).toEqual([
      { product: "assistant-ui", by: "agent" },
    ]);
    expect(events("setup_product_declined")).toEqual([
      { product: "unknown", by: "agent", reason: "unknown_product" },
    ]);
  });

  it("tracks a proposal once across retries and accepts it when the add lands", async () => {
    vi.useFakeTimers();
    const events = captureEvents();
    wire.addProduct.mockRejectedValueOnce(new Error("refused"));
    wire.state = {
      ...previous(),
      id: "s2",
      status: "planning",
      inputs: [proposal("p1", "assistant-ui")],
    };
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    await act(() => Promise.resolve());
    expect(events("setup_product_accepted")).toEqual([]);
    act(() => vi.advanceTimersByTime(5000));
    await act(() => Promise.resolve());
    expect(wire.addProduct).toHaveBeenCalledTimes(2);
    expect(events("setup_product_proposed")).toHaveLength(1);
    expect(events("setup_product_accepted")).toEqual([
      { product: "assistant-ui", by: "agent" },
    ]);
  });

  it("says once, as the retry starts, that a proposed product could not be added and keeps retrying every tick until it lands", async () => {
    vi.useFakeTimers();
    wire.addProduct
      .mockRejectedValueOnce(new Error("refused"))
      .mockRejectedValueOnce(new Error("refused"));
    wire.state = {
      ...previous(),
      id: "s2",
      status: "planning",
      inputs: [proposal("p1", "assistant-ui")],
    };
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    expect(wire.addProduct).toHaveBeenCalledOnce();

    await act(() => Promise.resolve());
    expect(mocks.toastError).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(5000));
    expect(wire.addProduct).toHaveBeenCalledTimes(2);
    expect(mocks.toastError).toHaveBeenCalledOnce();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Could not add assistant-ui to this setup. Trying again.",
    );

    await act(() => Promise.resolve());
    act(() => vi.advanceTimersByTime(5000));
    expect(wire.addProduct).toHaveBeenCalledTimes(3);
    expect(mocks.toastError).toHaveBeenCalledOnce();

    await act(() => Promise.resolve());
    act(() => vi.advanceTimersByTime(5000));
    expect(wire.addProduct).toHaveBeenCalledTimes(3);
  });

  it("says once, as the retry starts, that a proposal the catalog lacks could not be declined and declines it again", async () => {
    vi.useFakeTimers();
    wire.dismiss.mockRejectedValueOnce(new Error("refused"));
    wire.state = {
      ...previous(),
      id: "s2",
      status: "planning",
      inputs: [proposal("p2", "nope")],
    };
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    expect(wire.dismiss).toHaveBeenCalledOnce();

    await act(() => Promise.resolve());
    expect(mocks.toastError).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(5000));
    expect(wire.dismiss).toHaveBeenCalledTimes(2);
    expect(wire.dismiss).toHaveBeenLastCalledWith({ inputId: "p2" });
    expect(wire.addProduct).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledOnce();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Could not decline the agent's product proposal. Trying again.",
    );
  });

  it("stays quiet when a refused proposal is answered before the retry, as when another tab added it", async () => {
    vi.useFakeTimers();
    wire.addProduct.mockRejectedValueOnce(new Error("input-closed"));
    wire.state = {
      ...previous(),
      id: "s2",
      status: "planning",
      inputs: [proposal("p1", "assistant-ui")],
    };
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    expect(wire.addProduct).toHaveBeenCalledOnce();

    await act(() => Promise.resolve());
    setWire({
      ...wire.state!,
      inputs: [{ ...proposal("p1", "assistant-ui"), status: "answered" }],
    });
    act(() => vi.advanceTimersByTime(5000));
    expect(wire.addProduct).toHaveBeenCalledOnce();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("leaves a proposal alone once the checkout is closed", () => {
    wire.state = {
      ...previous(),
      id: "s2",
      status: "cancelled",
      inputs: [proposal("p1", "assistant-ui")],
    };
    render(<CheckoutSessionBridge session={session} onChange={vi.fn()} />);
    expect(wire.addProduct).not.toHaveBeenCalled();
    expect(wire.dismiss).not.toHaveBeenCalled();
  });
});
