// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  createEvent,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SetupWizard } from "./setup-wizard";
import {
  currentPlan,
  initialCheckoutState,
  openInputs,
  planNeedsReview,
  stepProgress,
  type Checkout,
} from "@/lib/checkout/protocol";
import type { CheckoutContextValue } from "@/components/checkout-provider";

const { push, finishCheckout, abandonCheckout, leavePage } = vi.hoisted(() => ({
  push: vi.fn(),
  finishCheckout: vi.fn(),
  abandonCheckout: vi.fn(),
  leavePage: vi.fn(),
}));

vi.mock("@/lib/navigation", () => ({ leavePage }));

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push }),
}));

vi.mock("@/lib/checkout/flow", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/checkout/flow")>()),
  finishCheckout,
  abandonCheckout,
}));

vi.mock("@/lib/checkout/session-store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/checkout/session-store")>()),
  getCheckoutSession: () => ({
    id: "test",
    products: ["assistant-ui"],
    startedAt: 1,
    link: "testLink1234",
  }),
}));

const scrollIntoView = vi.fn();
Element.prototype.scrollIntoView = scrollIntoView;

let reducedMotion = false;
window.matchMedia = (query: string) =>
  ({
    matches: query === "(prefers-reduced-motion: reduce)" && reducedMotion,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList;

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.unstubAllGlobals();
  reducedMotion = false;
  localStorage.clear();
});

const commands = {
  "checkout/message": vi.fn().mockResolvedValue(undefined),
  "checkout/answer": vi.fn().mockResolvedValue(undefined),
  "checkout/dismiss": vi.fn().mockResolvedValue(undefined),
  "checkout/plan": vi.fn().mockResolvedValue(undefined),
  "checkout/begin-plan": vi.fn().mockResolvedValue(undefined),
  "checkout/cancel": vi.fn().mockResolvedValue(undefined),
  "checkout/finish": vi.fn().mockResolvedValue(undefined),
} as unknown as CheckoutContextValue["commands"];

const context = (
  state: Checkout.State,
  agentPresent = true,
  session: Partial<CheckoutContextValue["session"]> = {},
): CheckoutContextValue => ({
  state,
  session: {
    id: "test",
    products: ["assistant-ui"],
    startedAt: 1,
    link: "testLink1234",
    ...session,
  },
  url: "http://localhost/test",
  degraded: false,
  agentPresent,
  openInputs: openInputs(state),
  plan: currentPlan(state),
  planPending: planNeedsReview(state),
  progress: stepProgress(state),
  attentionKey: "",
  connection: { status: "connected", degraded: false, reconnect: () => {} },
  commands,
});

const connected = (overrides: Partial<Checkout.State>): Checkout.State => ({
  ...initialCheckoutState(),
  createdAt: 1,
  agent: {
    ...initialCheckoutState().agent,
    lastSeenAt: 1,
    connected: true,
    kind: "claude",
  },
  ...overrides,
});

const footer = () => within(screen.getByRole("contentinfo"));

const captureEvents = () => {
  const capture = vi.fn();
  window.posthog = { capture };
  return (event: string) =>
    capture.mock.calls
      .filter(([name]) => name === event)
      .map(([, properties]) => properties);
};

const observeRow = () => {
  let callback: IntersectionObserverCallback | undefined;
  let options: IntersectionObserverInit | undefined;
  let target: Element | undefined;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(
        observe: IntersectionObserverCallback,
        init?: IntersectionObserverInit,
      ) {
        callback = observe;
        options = init;
      }
      observe(element: Element) {
        target = element;
      }
      disconnect() {
        target = undefined;
      }
    },
  );
  return {
    observed: () => target,
    options: () => options,
    intersect: (
      isIntersecting: boolean,
      intersectionRatio = isIntersecting ? 1 : 0,
    ) =>
      callback?.(
        [
          {
            target,
            isIntersecting,
            intersectionRatio,
          } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      ),
  };
};

describe("SetupWizard", () => {
  it("opens a setup the agent started on its work, with where it is connected and no prompt to paste", () => {
    const state = connected({
      status: "planning",
      agent: {
        ...initialCheckoutState().agent,
        lastSeenAt: Date.now(),
        connected: true,
        kind: "claude",
        cwd: "/Users/me/app",
      },
    });
    render(<SetupWizard checkout={context(state, true)} />);
    expect(screen.getByTestId("agent-connection").textContent).toBe(
      "Connected to Claude Code in /Users/me/app",
    );
    expect(screen.queryByRole("button", { name: "Copy prompt" })).toBeNull();
    expect(screen.queryByText(/npx setup-agent/)).toBeNull();
    expect(footer().getByRole("button", { name: "Back" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("waits for the agent that started the setup instead of asking to paste a prompt", () => {
    render(
      <SetupWizard
        checkout={context({ ...initialCheckoutState(), createdAt: 1 }, false)}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Waiting for your agent" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy prompt" })).toBeNull();
  });

  it("pins the title and progress bar above the scrolling step list and keeps the step in progress in view", () => {
    const steps = (activeId: string): Checkout.Step[] =>
      ["s1", "s2", "s3"].map((id, index) => ({
        id,
        title: `Step ${index + 1}`,
        status: id < activeId ? "done" : id === activeId ? "active" : "pending",
        createdAt: index,
      }));
    const installing = (activeId: string) =>
      context(connected({ status: "installing", steps: steps(activeId) }));
    const scrolled = () =>
      scrollIntoView.mock.contexts.map(
        (element) =>
          within(element as HTMLElement).getByText(/^Step \d$/).textContent,
      );
    const { rerender } = render(<SetupWizard checkout={installing("s1")} />);
    const list = screen.getByRole("list", { name: "Installation steps" });
    const scroller = list.closest(".overflow-y-auto")!;
    expect(scroller.contains(screen.getByRole("heading", { level: 1 }))).toBe(
      false,
    );
    expect(scroller.contains(screen.getByRole("progressbar"))).toBe(false);
    expect(scroller.className).toContain(
      "[mask-image:linear-gradient(to_bottom,transparent,black_1.5rem,black_calc(100%_-_4rem),transparent)]",
    );
    expect(list.className).toContain("pb-6");
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "center" });
    expect(scrolled()).toEqual(["Step 1"]);
    expect(
      within(list).getByRole("listitem", { current: "step" }).textContent,
    ).toContain("Step 1");

    rerender(<SetupWizard checkout={installing("s1")} />);
    expect(scrolled()).toEqual(["Step 1"]);

    rerender(<SetupWizard checkout={installing("s3")} />);
    expect(scrolled()).toEqual(["Step 1", "Step 3"]);
    expect(
      within(list).getByRole("listitem", { current: "step" }).textContent,
    ).toContain("Step 3");
  });

  it("labels a step for a product the agent discovered, by the setup's name for it or by its identifier", () => {
    const step = (id: string, product: string): Checkout.Step => ({
      id,
      title: `Step ${id.slice(1)}`,
      product,
      status: "pending",
      createdAt: 0,
    });
    render(
      <SetupWizard
        checkout={context(
          connected({
            status: "installing",
            products: [{ slug: "assistant-ui", name: "assistant-ui" }],
            steps: [
              step("s1", "assistant-ui"),
              step("s2", "cloud"),
              step("s3", "convex"),
            ],
          }),
        )}
      />,
    );
    const eyebrows = within(
      screen.getByRole("list", { name: "Installation steps" }),
    )
      .getAllByRole("listitem")
      .map((item) => item.querySelector("p.mb-1")?.textContent);
    expect(eyebrows).toEqual(["assistant-ui", "cloud", "convex", undefined]);
  });

  it("shows the list being planned and written until a step starts, then the progress", () => {
    const step = (id: string, status: Checkout.StepStatus): Checkout.Step => ({
      id,
      title: `Step ${id.slice(1)}`,
      status,
      createdAt: 0,
    });
    const installing = (steps: Checkout.Step[]) =>
      context(connected({ status: "installing", steps }));
    const titles = () =>
      within(screen.getByRole("list", { name: "Installation steps" }))
        .getAllByRole("listitem")
        .map((item) => item.querySelector("p")!.textContent);
    const { rerender } = render(<SetupWizard checkout={installing([])} />);
    expect(titles()).toEqual(["Planning the steps…"]);
    expect(
      screen.getByRole("progressbar", { name: "Planning the steps" }),
    ).toBeTruthy();
    expect(screen.queryByText(/steps done/)).toBeNull();

    rerender(
      <SetupWizard
        checkout={installing([step("s1", "pending"), step("s2", "pending")])}
      />,
    );
    expect(titles()).toEqual(["Step 1", "Step 2", "Writing the next step…"]);
    expect(
      screen.getByRole("progressbar", { name: "Planning the steps" }),
    ).toBeTruthy();
    expect(screen.queryByText(/steps done/)).toBeNull();

    rerender(
      <SetupWizard
        checkout={installing([step("s1", "active"), step("s2", "pending")])}
      />,
    );
    expect(titles()).toEqual(["Step 1", "Step 2"]);
    expect(
      screen
        .getByRole("progressbar", { name: "Step 1" })
        .getAttribute("aria-valuenow"),
    ).toBe("0");
    expect(screen.getByText("0 of 2 steps done")).toBeTruthy();
  });

  it("animates the steps in as they are written and fades the drafting row out once the first one starts", () => {
    const step = (id: string, status: Checkout.StepStatus): Checkout.Step => ({
      id,
      title: `Step ${id.slice(1)}`,
      status,
      createdAt: 0,
    });
    const installing = (steps: Checkout.Step[]) =>
      context(connected({ status: "installing", steps }));
    const row = (title: string) => screen.getByText(title).closest("li")!;
    const fade = (title: string) => row(title).firstElementChild!.className;
    vi.useFakeTimers();
    const { rerender } = render(<SetupWizard checkout={installing([])} />);
    const planning = row("Planning the steps…");
    expect(planning.className).toContain("motion-safe:animate-unfold");
    expect(fade("Planning the steps…")).toContain("motion-safe:fade-in");
    expect(planning.querySelector("svg")!.getAttribute("class")).toContain(
      "motion-safe:animate-[spin_3s_linear_infinite]",
    );
    expect(within(planning).getByText("being written")).toBeTruthy();

    rerender(
      <SetupWizard
        checkout={installing([step("s1", "pending"), step("s2", "pending")])}
      />,
    );
    expect(row("Step 1").className).toContain("motion-safe:animate-unfold");
    expect(fade("Step 1")).toContain("motion-safe:slide-in-from-bottom-2");
    expect(fade("Writing the next step…")).toContain("motion-safe:fade-in");

    rerender(
      <SetupWizard
        checkout={installing([step("s1", "active"), step("s2", "pending")])}
      />,
    );
    const drafting = row("Writing the next step…");
    expect(drafting.getAttribute("aria-hidden")).toBe("true");
    expect(drafting.className).toContain("motion-safe:animate-fold");
    expect(drafting.className).not.toContain("motion-safe:animate-unfold");
    expect(fade("Writing the next step…")).toContain("motion-safe:fade-out");
    expect(fade("Writing the next step…")).not.toContain("motion-safe:fade-in");
    expect(screen.getByText("0 of 2 steps done").className).toContain(
      "motion-safe:fade-in",
    );
    act(() => vi.advanceTimersByTime(300));
    expect(screen.queryByText("Writing the next step…")).toBeNull();
    vi.useRealTimers();
  });

  it("streams the agent's lines under their step, keeping it centered as they arrive, open while it runs and folded once it is done", () => {
    const step = (
      id: string,
      title: string,
      status: Checkout.StepStatus,
    ): Checkout.Step => ({ id, title, status, createdAt: 0 });
    const line = (
      id: string,
      stepId: string,
      text: string,
    ): Checkout.LogEntry => ({
      id,
      role: "agent",
      phase: "installing",
      at: Number(id.slice(1)),
      text,
      stepId,
    });
    const installing = (
      second: Checkout.StepStatus,
      third: Checkout.StepStatus,
      ...later: Checkout.LogEntry[]
    ) =>
      context(
        connected({
          status: "installing",
          steps: [
            step("s1", "Add the route", "done"),
            step("s2", "Wire the runtime", second),
            step("s3", "Mount the thread", third),
          ],
          log: [
            line("l1", "s1", "Created app/api/chat/route.ts"),
            line("l2", "s1", "Completed: Add the route"),
            line("l3", "s2", "Installing @assistant-ui/react"),
            line("l4", "s2", "Writing app/assistant.tsx"),
            ...later,
          ],
        }),
      );
    const rows = () =>
      Array.from(
        screen
          .getByRole("list", { name: "Installation steps" })
          .querySelectorAll(":scope > li"),
      ) as HTMLElement[];
    const centered = () =>
      scrollIntoView.mock.contexts.map(
        (element) => (element as HTMLElement).querySelector("p")!.textContent,
      );
    scrollIntoView.mockClear();
    const { rerender } = render(
      <SetupWizard checkout={installing("active", "pending")} />,
    );
    const [first, second, third] = rows();
    const doneToggle = within(first!).getByRole("button", {
      name: "1 line from Claude Code for Add the route",
    });
    expect(doneToggle.getAttribute("aria-expanded")).toBe("false");
    expect(within(first!).queryByRole("log")).toBeNull();
    const liveToggle = within(second!).getByRole("button", {
      name: "2 lines from Claude Code for Wire the runtime",
    });
    expect(liveToggle.getAttribute("aria-expanded")).toBe("true");
    const live = within(second!).getByRole("log");
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(
      within(live)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Installing @assistant-ui/react", "Writing app/assistant.tsx"]);
    expect(within(third!).queryByRole("button")).toBeNull();
    expect(centered()).toEqual(["Wire the runtime"]);

    fireEvent.click(doneToggle);
    expect(
      within(within(first!).getByRole("log"))
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Created app/api/chat/route.ts"]);
    expect(within(first!).getByRole("log").getAttribute("aria-live")).toBe(
      "off",
    );

    const wrapped = line("l5", "s2", "Wrapped the app in the runtime provider");
    rerender(
      <SetupWizard checkout={installing("active", "pending", wrapped)} />,
    );
    expect(centered()).toEqual(["Wire the runtime", "Wire the runtime"]);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "center" });
    rerender(
      <SetupWizard
        checkout={installing(
          "active",
          "pending",
          wrapped,
          line("l6", "s1", "Re-exported the route handler"),
        )}
      />,
    );
    expect(centered()).toEqual(["Wire the runtime", "Wire the runtime"]);

    rerender(<SetupWizard checkout={installing("done", "active")} />);
    expect(
      within(rows()[1]!)
        .getByRole("button", { name: /^2 lines from Claude Code/ })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(
      within(rows()[0]!)
        .getByRole("button", { name: /^1 line from Claude Code/ })
        .getAttribute("aria-expanded"),
    ).toBe("true");
  });

  it("mounts the running step's log before its first line, so a screen reader announces that line too", () => {
    const step = (
      id: string,
      title: string,
      status: Checkout.StepStatus,
    ): Checkout.Step => ({ id, title, status, createdAt: 0 });
    const installing = (...log: Checkout.LogEntry[]) =>
      context(
        connected({
          status: "installing",
          steps: [
            step("s1", "Add the route", "done"),
            step("s2", "Wire the runtime", "active"),
          ],
          log,
        }),
      );
    const rows = () =>
      Array.from(
        screen
          .getByRole("list", { name: "Installation steps" })
          .querySelectorAll(":scope > li"),
      ) as HTMLElement[];
    const { rerender } = render(<SetupWizard checkout={installing()} />);
    const [done, running] = rows();
    expect(within(done!).queryByRole("log")).toBeNull();
    expect(within(done!).queryByRole("button")).toBeNull();
    const log = within(running!).getByRole("log");
    expect(log.getAttribute("aria-live")).toBe("polite");
    expect(log.textContent).toBe("");
    expect(log.className).toBe("sr-only");
    expect(within(running!).queryByRole("button")).toBeNull();

    rerender(
      <SetupWizard
        checkout={installing({
          id: "l1",
          role: "agent",
          phase: "installing",
          at: 1,
          text: "Installing @assistant-ui/react",
          stepId: "s2",
        })}
      />,
    );
    const row = rows()[1]!;
    expect(within(row).getByRole("log")).toBe(log);
    expect(log.className).not.toContain("sr-only");
    expect(log.className).toContain("bg-muted");
    expect(
      within(log)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Installing @assistant-ui/react"]);
    expect(
      within(row)
        .getByRole("button", {
          name: "1 line from Claude Code for Wire the runtime",
        })
        .getAttribute("aria-expanded"),
    ).toBe("true");
  });

  describe("following the step in progress", () => {
    const step = (id: string, status: Checkout.StepStatus): Checkout.Step => ({
      id,
      title: `Step ${id.slice(1)}`,
      status,
      createdAt: 0,
    });
    const installing = (activeId: "s1" | "s2", lines: string[]) =>
      context(
        connected({
          status: "installing",
          steps: [
            step("s1", activeId === "s1" ? "active" : "done"),
            step("s2", activeId === "s2" ? "active" : "pending"),
          ],
          log: lines.map((stepId, index): Checkout.LogEntry => ({
            id: `l${index + 1}`,
            role: "agent",
            phase: "installing",
            at: index + 1,
            text: `Line ${index + 1}`,
            stepId,
          })),
        }),
      );
    const stream = (count: number) =>
      installing(
        "s1",
        Array.from({ length: count }, () => "s1"),
      );
    const centered = () =>
      scrollIntoView.mock.contexts.map(
        (element) =>
          within(element as HTMLElement).getByText(/^Step \d$/).textContent,
      );
    const row = () => screen.getByRole("listitem", { current: "step" });

    it("re-centers the row once its unfold animation ends, even when the unfolding pushed it out of view, unless the reader has paused following", () => {
      const observer = observeRow();
      scrollIntoView.mockClear();
      const { rerender } = render(<SetupWizard checkout={stream(1)} />);
      expect(centered()).toEqual(["Step 1"]);
      const list = screen.getByRole("list", { name: "Installation steps" });
      // jsdom has no AnimationEvent, so the name is pinned onto a plain event.
      const animationEnd = (animationName: string) => {
        const event = createEvent.animationEnd(row());
        Object.defineProperty(event, "animationName", { value: animationName });
        fireEvent(row(), event);
      };

      animationEnd("fade-in");
      expect(centered()).toEqual(["Step 1"]);

      animationEnd("unfold");
      expect(centered()).toEqual(["Step 1", "Step 1"]);

      observer.intersect(false);
      animationEnd("unfold");
      expect(centered()).toEqual(["Step 1", "Step 1", "Step 1"]);
      rerender(<SetupWizard checkout={stream(2)} />);
      expect(centered()).toEqual(["Step 1", "Step 1", "Step 1", "Step 1"]);

      fireEvent.wheel(list);
      animationEnd("unfold");
      expect(centered()).toEqual(["Step 1", "Step 1", "Step 1", "Step 1"]);
    });

    it("ignores the unfold of a step the agent adds later, so it does not pull a reader back", () => {
      const observer = observeRow();
      scrollIntoView.mockClear();
      const { rerender } = render(<SetupWizard checkout={stream(1)} />);
      expect(centered()).toEqual(["Step 1"]);
      observer.intersect(false);

      rerender(
        <SetupWizard
          checkout={context(
            connected({
              status: "installing",
              steps: [
                step("s1", "active"),
                step("s2", "pending"),
                step("s3", "pending"),
              ],
              log: [
                {
                  id: "l1",
                  role: "agent",
                  phase: "installing",
                  at: 1,
                  text: "Line 1",
                  stepId: "s1",
                },
              ],
            }),
          )}
        />,
      );
      const added = screen.getByText("Step 3").closest("li")!;
      const event = createEvent.animationEnd(added);
      Object.defineProperty(event, "animationName", { value: "unfold" });
      fireEvent(added, event);
      expect(centered()).toEqual(["Step 1"]);
    });

    it("re-centers the row on every line of a sustained stream while it stays in view", () => {
      const observer = observeRow();
      scrollIntoView.mockClear();
      const { rerender } = render(<SetupWizard checkout={stream(1)} />);
      expect(observer.observed()).toBe(row());
      observer.intersect(true);
      for (let count = 2; count <= 10; count += 1) {
        rerender(<SetupWizard checkout={stream(count)} />);
        observer.intersect(true);
      }
      expect(centered()).toEqual(Array.from({ length: 10 }, () => "Step 1"));
    });

    it("stays put once the row has scrolled out of view and follows again when the step changes", () => {
      const observer = observeRow();
      scrollIntoView.mockClear();
      const { rerender } = render(<SetupWizard checkout={stream(1)} />);
      expect(centered()).toEqual(["Step 1"]);
      observer.intersect(false);
      rerender(<SetupWizard checkout={stream(2)} />);
      expect(centered()).toEqual(["Step 1"]);

      rerender(<SetupWizard checkout={installing("s2", ["s1", "s1", "s2"])} />);
      expect(centered()).toEqual(["Step 1", "Step 2"]);
      expect(observer.observed()).toBe(row());
      rerender(
        <SetupWizard checkout={installing("s2", ["s1", "s1", "s2", "s2"])} />,
      );
      expect(centered()).toEqual(["Step 1", "Step 2", "Step 2"]);
    });

    it("pauses once the reader moves the list and resumes when the row is fully back in view", () => {
      const observer = observeRow();
      scrollIntoView.mockClear();
      const { rerender } = render(<SetupWizard checkout={stream(1)} />);
      expect(centered()).toEqual(["Step 1"]);
      expect(observer.options()).toEqual({ threshold: [0, 1] });
      const list = screen.getByRole("list", { name: "Installation steps" });

      fireEvent.wheel(list);
      rerender(<SetupWizard checkout={stream(2)} />);
      expect(centered()).toEqual(["Step 1"]);
      observer.intersect(true, 0.5);
      rerender(<SetupWizard checkout={stream(3)} />);
      expect(centered()).toEqual(["Step 1"]);

      observer.intersect(true);
      rerender(<SetupWizard checkout={stream(4)} />);
      expect(centered()).toEqual(["Step 1", "Step 1"]);

      fireEvent.wheel(list);
      rerender(
        <SetupWizard
          checkout={installing("s2", ["s1", "s1", "s1", "s1", "s2"])}
        />,
      );
      expect(centered()).toEqual(["Step 1", "Step 1", "Step 2"]);
    });

    it("pauses when the reader scrolls the list with the keyboard", () => {
      const observer = observeRow();
      scrollIntoView.mockClear();
      const { rerender } = render(<SetupWizard checkout={stream(1)} />);
      expect(centered()).toEqual(["Step 1"]);
      const list = screen.getByRole("list", { name: "Installation steps" });

      fireEvent.keyDown(list, { key: "a" });
      rerender(<SetupWizard checkout={stream(2)} />);
      expect(centered()).toEqual(["Step 1", "Step 1"]);

      fireEvent.keyDown(
        within(row()).getByRole("button", {
          name: "2 lines from Claude Code for Step 1",
        }),
        { key: " " },
      );
      rerender(<SetupWizard checkout={stream(3)} />);
      expect(centered()).toEqual(["Step 1", "Step 1", "Step 1"]);

      fireEvent.keyDown(list, { key: "PageUp" });
      rerender(<SetupWizard checkout={stream(4)} />);
      expect(centered()).toEqual(["Step 1", "Step 1", "Step 1"]);

      observer.intersect(true);
      rerender(<SetupWizard checkout={stream(5)} />);
      expect(centered()).toEqual(["Step 1", "Step 1", "Step 1", "Step 1"]);
    });

    it("pauses on a press on the list itself but not on a step's disclosure", () => {
      observeRow();
      scrollIntoView.mockClear();
      const { rerender } = render(<SetupWizard checkout={stream(1)} />);
      expect(centered()).toEqual(["Step 1"]);
      const list = screen.getByRole("list", { name: "Installation steps" });

      fireEvent.pointerDown(
        within(row()).getByRole("button", {
          name: "1 line from Claude Code for Step 1",
        }),
      );
      rerender(<SetupWizard checkout={stream(2)} />);
      expect(centered()).toEqual(["Step 1", "Step 1"]);

      fireEvent.pointerDown(list);
      rerender(<SetupWizard checkout={stream(3)} />);
      expect(centered()).toEqual(["Step 1", "Step 1"]);
    });

    it("keeps following when the reader scrolls inside the running step's panel, as long as the panel itself can scroll", () => {
      observeRow();
      scrollIntoView.mockClear();
      const { rerender } = render(<SetupWizard checkout={stream(1)} />);
      expect(centered()).toEqual(["Step 1"]);
      const log = within(row()).getByRole("log");
      Object.defineProperty(log, "scrollHeight", { value: 400 });
      Object.defineProperty(log, "clientHeight", { value: 160 });

      fireEvent.wheel(log);
      rerender(<SetupWizard checkout={stream(2)} />);
      expect(centered()).toEqual(["Step 1", "Step 1"]);
    });

    it("pauses when the reader wheels over a panel that does not scroll, since the list takes that scroll", () => {
      observeRow();
      scrollIntoView.mockClear();
      const { rerender } = render(<SetupWizard checkout={stream(1)} />);
      expect(centered()).toEqual(["Step 1"]);

      fireEvent.wheel(within(row()).getByRole("log"));
      rerender(<SetupWizard checkout={stream(2)} />);
      expect(centered()).toEqual(["Step 1"]);
    });
  });

  it("fills the install bar with time within the current step and snaps to the step count when one completes", () => {
    const step = (id: string, status: Checkout.StepStatus): Checkout.Step => ({
      id,
      title: `Step ${id.slice(1)}`,
      status,
      createdAt: 0,
    });
    const installing = (steps: Checkout.Step[]) =>
      context(connected({ status: "installing", steps }));
    const value = () =>
      Number(screen.getByRole("progressbar").getAttribute("aria-valuenow"));
    vi.useFakeTimers();
    const { rerender } = render(<SetupWizard checkout={installing([])} />);
    expect(value()).toBe(0);
    act(() => vi.advanceTimersByTime(10_000));
    const planned = value();
    expect(planned).toBeGreaterThan(0);
    act(() => vi.advanceTimersByTime(10_000));
    expect(value()).toBeGreaterThan(planned);
    expect(value()).toBeLessThan(100);

    const running = (first: Checkout.StepStatus, second: Checkout.StepStatus) =>
      installing([step("s1", "done"), step("s2", first), step("s3", second)]);
    rerender(<SetupWizard checkout={running("active", "pending")} />);
    expect(value()).toBe(33);
    act(() => vi.advanceTimersByTime(10_000));
    const partial = value();
    expect(partial).toBeGreaterThan(33);
    expect(partial).toBeLessThan(67);
    act(() => vi.advanceTimersByTime(60_000));
    expect(value()).toBeGreaterThan(partial);
    expect(value()).toBeLessThan(67);

    rerender(<SetupWizard checkout={running("done", "active")} />);
    expect(value()).toBe(67);
    act(() => vi.advanceTimersByTime(5_000));
    expect(value()).toBeGreaterThan(67);
    vi.useRealTimers();
  });

  it("tells what the agent is doing in the footer's corner once it has connected", () => {
    const indicator = () => screen.getByTestId("agent-indicator").title;
    const { rerender } = render(
      <SetupWizard checkout={context(initialCheckoutState(), false)} />,
    );
    expect(screen.queryByTestId("agent-indicator")).toBeNull();
    rerender(
      <SetupWizard
        checkout={context({
          ...initialCheckoutState(),
          status: "installing",
          agent: {
            ...initialCheckoutState().agent,
            kind: "claude",
            lastSeenAt: 1,
          },
        })}
      />,
    );
    expect(indicator()).toBe("Claude Code is working");
    rerender(
      <SetupWizard
        checkout={context({
          ...initialCheckoutState(),
          status: "planning",
          agent: {
            ...initialCheckoutState().agent,
            kind: "claude",
            lastSeenAt: 1,
          },
          inputs: [
            {
              id: "q1",
              prompt: "Which framework?",
              kind: "text",
              phase: "planning",
              optional: false,
              status: "open",
              createdAt: 1,
            },
          ],
        })}
      />,
    );
    expect(indicator()).toBe("Claude Code needs you");
  });

  it("covers the wizard with an undismissable dialog until the agent reconnects", async () => {
    const { rerender } = render(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), false)}
      />,
    );
    const dialog = screen.getByRole("dialog", {
      name: "Claude Code disconnected",
    });
    expect(dialog.textContent).toContain("picks up where it left off");
    expect(dialog.textContent).toContain("npx setup-agent");
    expect(
      within(dialog)
        .getAllByRole("button")
        .map(
          (button) => button.getAttribute("aria-label") ?? button.textContent,
        ),
    ).toEqual(["Copy prompt", "More options"]);
    expect(within(dialog).queryByRole("button", { name: "Close" })).toBeNull();
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true),
    );
    fireEvent.keyDown(dialog, { key: "Escape" });
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    expect(screen.getByRole("dialog")).toBe(dialog);
    rerender(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), true)}
      />,
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("leaves the setup running from the disconnected dialog", async () => {
    render(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), false)}
      />,
    );
    const dialog = screen.getByRole("dialog", {
      name: "Claude Code disconnected",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "More options" }),
    );
    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: "Leave, setup keeps running",
      }),
    );
    expect(leavePage).toHaveBeenCalledOnce();
    expect(commands["checkout/cancel"]).not.toHaveBeenCalled();
    expect(abandonCheckout).not.toHaveBeenCalled();
  });

  it("ends the setup from the disconnected dialog once confirmed", async () => {
    render(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), false)}
      />,
    );
    const dialog = screen.getByRole("dialog", {
      name: "Claude Code disconnected",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "More options" }),
    );
    fireEvent.click(await screen.findByRole("menuitem", { name: "End setup" }));
    const confirm = await screen.findByRole("dialog", {
      name: "End this setup?",
    });
    expect(commands["checkout/cancel"]).not.toHaveBeenCalled();
    fireEvent.click(within(confirm).getByRole("button", { name: "End setup" }));
    await waitFor(() =>
      expect(commands["checkout/cancel"]).toHaveBeenCalledWith({ id: "test" }),
    );
    await waitFor(() => expect(abandonCheckout).toHaveBeenCalled());
  });

  it("drops the end confirmation when the agent reconnects", async () => {
    const { rerender } = render(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), false)}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "More options" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "End setup" }));
    await screen.findByRole("dialog", { name: "End this setup?" });
    rerender(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), true)}
      />,
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    rerender(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), false)}
      />,
    );
    await screen.findByRole("dialog", { name: "Claude Code disconnected" });
    expect(
      screen.queryByRole("dialog", { name: "End this setup?" }),
    ).toBeNull();
    expect(commands["checkout/cancel"]).not.toHaveBeenCalled();
  });

  it("lets a quiet agent run one long command before covering the page", () => {
    vi.useFakeTimers({ now: 100_000 });
    const state = connected({
      status: "installing",
      agent: {
        ...connected({}).agent,
        // Past the presence window, but well inside the grace.
        lastSeenAt: 100_000 - 20_000,
      },
    });
    render(<SetupWizard checkout={context(state, false)} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(24_000));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(2_000));
    expect(
      screen.getByRole("dialog", { name: "Claude Code disconnected" }),
    ).toBeDefined();
  });

  it("keeps Finish reachable when the agent leaves after proposing to finish", async () => {
    const state = connected({
      status: "installing",
      completion: { proposedAt: 5 },
      steps: [{ id: "s1", title: "Install", status: "done", createdAt: 4 }],
    });
    render(<SetupWizard checkout={context(state, false)} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Claude Code finished",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByText(/Claude Code is no longer connected/).textContent,
    ).toContain("Finish does not need it");
    finishCheckout.mockClear();
    vi.mocked(commands["checkout/finish"]).mockClear();
    fireEvent.click(footer().getByRole("button", { name: "Finish" }));
    await waitFor(() => expect(commands["checkout/finish"]).toHaveBeenCalled());
    await waitFor(() => expect(finishCheckout).toHaveBeenCalled());
  });

  it("keeps the disconnected dialog away when the user steps back from a finished setup the agent left", () => {
    const events = captureEvents();
    const state = connected({
      status: "installing",
      completion: { proposedAt: 5 },
      steps: [{ id: "s1", title: "Install", status: "done", createdAt: 4 }],
    });
    render(<SetupWizard checkout={context(state, false)} />);
    fireEvent.click(footer().getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Installation",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(events("setup_error")).toEqual([]);
  });

  it("keeps Finish reachable when the agent leaves while working on a follow-up", () => {
    const state = connected({
      status: "installing",
      completion: { proposedAt: 5 },
      log: [
        { id: "l1", role: "user", phase: "installing", at: 6, text: "More" },
      ],
      steps: [
        { id: "s1", title: "Add the route", status: "active", createdAt: 7 },
      ],
    });
    render(<SetupWizard checkout={context(state, false)} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Installing",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByText(/Claude Code is no longer connected/),
    ).toBeDefined();
    expect(footer().getByRole("button", { name: "Finish" })).toHaveProperty(
      "disabled",
      false,
    );
  });

  it("puts a question's answer on the Next button and sends it from the footer", async () => {
    const state = connected({
      status: "planning",
      inputs: [
        {
          id: "q1",
          prompt: "Which route?",
          kind: "text",
          phase: "planning",
          optional: true,
          status: "open",
          createdAt: 2,
        },
      ],
    });
    render(<SetupWizard checkout={context(state)} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Which route?",
    );
    const next = footer().getByRole("button", { name: "Next" });
    expect(next).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByRole("textbox", { name: "Which route?" }), {
      target: { value: "/api/chat" },
    });
    expect(next).toHaveProperty("disabled", false);
    fireEvent.click(next);
    await waitFor(() =>
      expect(commands["checkout/answer"]).toHaveBeenCalledWith({
        inputId: "q1",
        answer: "/api/chat",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Skip this question" }));
    await waitFor(() =>
      expect(commands["checkout/dismiss"]).toHaveBeenCalledWith({
        inputId: "q1",
      }),
    );
  });

  it("walks a model question's steps with the footer's Back and Next", async () => {
    const state = connected({
      status: "planning",
      inputs: [
        {
          id: "model",
          prompt: "Which model?",
          kind: "model",
          phase: "planning",
          options: [{ id: "openai", label: "OpenAI" }],
          default: "openai",
          optional: false,
          status: "open",
          createdAt: 2,
        },
      ],
    });
    render(<SetupWizard checkout={context(state)} />);
    fireEvent.click(footer().getByRole("button", { name: "Next" }));
    expect(footer().getByRole("button", { name: "Next" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("button", { name: "Test key" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.click(footer().getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Which model?",
    );
    expect(screen.queryByRole("button", { name: "Test key" })).toBeNull();
    fireEvent.click(footer().getByRole("button", { name: "Next" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Skip, I’ll add it myself" }),
    );
    fireEvent.change(screen.getByLabelText("Model"), {
      target: { value: "gpt-5" },
    });
    fireEvent.click(footer().getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(commands["checkout/answer"]).toHaveBeenCalledWith({
        inputId: "model",
        answer: JSON.stringify({ provider: "openai", model: "gpt-5" }),
      }),
    );
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  });

  it("cancels from the footer after confirming", async () => {
    render(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), true)}
      />,
    );
    fireEvent.click(footer().getByRole("button", { name: "Cancel" }));
    fireEvent.click(await screen.findByRole("button", { name: "End setup" }));
    await waitFor(() => expect(commands["checkout/cancel"]).toHaveBeenCalled());
    await waitFor(() => expect(abandonCheckout).toHaveBeenCalled());
    expect(finishCheckout).not.toHaveBeenCalled();
  });

  it("ends the setup without waiting on the session while the page has lost the connection to it", async () => {
    const cancel = vi.mocked(commands["checkout/cancel"]);
    cancel.mockClear();
    abandonCheckout.mockClear();
    push.mockClear();
    cancel.mockReturnValueOnce(new Promise<never>(() => {}));
    const onExit = vi.fn();
    render(
      <SetupWizard
        checkout={{
          ...context(connected({ status: "planning" }), true),
          degraded: true,
          connection: {
            status: "retrying",
            degraded: true,
            attempt: 3,
            reconnect: () => {},
          },
        }}
        onExit={onExit}
      />,
    );
    fireEvent.click(footer().getByRole("button", { name: "Cancel" }));
    fireEvent.click(await screen.findByRole("button", { name: "End setup" }));
    await waitFor(() => expect(abandonCheckout).toHaveBeenCalled());
    expect(cancel).toHaveBeenCalled();
    expect(onExit).toHaveBeenCalled();
  });

  it("waits for the cancel through a brief reconnect that has not outlasted the grace", async () => {
    const cancel = vi.mocked(commands["checkout/cancel"]);
    let deliver = () => {};
    cancel.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        deliver = resolve;
      }),
    );
    render(
      <SetupWizard
        checkout={{
          ...context(connected({ status: "planning" }), true),
          connection: {
            status: "connecting",
            degraded: false,
            reconnect: () => {},
          },
        }}
      />,
    );
    fireEvent.click(footer().getByRole("button", { name: "Cancel" }));
    fireEvent.click(await screen.findByRole("button", { name: "End setup" }));
    await waitFor(() => expect(cancel).toHaveBeenCalled());
    expect(abandonCheckout).not.toHaveBeenCalled();
    deliver();
    await waitFor(() => expect(abandonCheckout).toHaveBeenCalled());
  });

  it("ends the setup locally when the connection drops while the cancel is pending", async () => {
    const cancel = vi.mocked(commands["checkout/cancel"]);
    cancel.mockReturnValueOnce(new Promise<never>(() => {}));
    const checkout = context(connected({ status: "planning" }), true);
    const { rerender } = render(<SetupWizard checkout={checkout} />);
    fireEvent.click(footer().getByRole("button", { name: "Cancel" }));
    fireEvent.click(await screen.findByRole("button", { name: "End setup" }));
    await waitFor(() => expect(cancel).toHaveBeenCalled());
    expect(abandonCheckout).not.toHaveBeenCalled();
    rerender(<SetupWizard checkout={{ ...checkout, degraded: true }} />);
    await waitFor(() => expect(abandonCheckout).toHaveBeenCalled());
  });

  it("asks before ending the setup on Escape, unless the key was pressed inside a dialog", async () => {
    render(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), true)}
      />,
    );
    const cancel = vi.mocked(commands["checkout/cancel"]);
    cancel.mockClear();
    push.mockClear();
    fireEvent.keyDown(document.body, { key: "Escape" });
    const dialog = await screen.findByRole("dialog", {
      name: "End this setup?",
    });
    expect(cancel).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep going" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "End this setup?" }),
      ).toBeNull(),
    );
    fireEvent.keyDown(document.body, { key: "Escape" });
    const again = await screen.findByRole("dialog", {
      name: "End this setup?",
    });
    fireEvent.click(within(again).getByRole("button", { name: "End setup" }));
    await waitFor(() => expect(cancel).toHaveBeenCalled());
  });

  it("keeps Cancel disabled while looking back at a finished setup", () => {
    const state = connected({
      status: "done",
      steps: [{ id: "s1", title: "Install", status: "done", createdAt: 4 }],
    });
    render(<SetupWizard checkout={context(state, false)} />);
    fireEvent.click(footer().getByRole("button", { name: "Back" }));
    expect(footer().getByRole("button", { name: "Cancel" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("keeps Finish on the footer while the agent works on a follow-up", () => {
    const state = connected({
      status: "installing",
      completion: { proposedAt: 5 },
      log: [
        { id: "l1", role: "user", phase: "installing", at: 6, text: "More" },
      ],
      steps: [
        { id: "s1", title: "Add the route", status: "active", createdAt: 7 },
      ],
    });
    render(<SetupWizard checkout={context(state)} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Installing",
    );
    expect(footer().getByRole("button", { name: "Finish" })).toHaveProperty(
      "disabled",
      false,
    );
  });

  it("finishes from the footer once the agent proposes it and leaves the products installed", async () => {
    const state = connected({
      status: "installing",
      completion: { proposedAt: 5 },
    });
    render(<SetupWizard checkout={context(state, true)} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Claude Code finished",
    );
    fireEvent.click(footer().getByRole("button", { name: "Finish" }));
    await waitFor(() => expect(commands["checkout/finish"]).toHaveBeenCalled());
    await waitFor(() => expect(finishCheckout).toHaveBeenCalled());
    expect(abandonCheckout).not.toHaveBeenCalled();
  });

  it("installs the plan from the footer and moves change requests into the body", async () => {
    const state = connected({
      status: "planning",
      plans: [
        {
          revision: 1,
          markdown:
            "## What I found\n\n- **App:** Next.js\n\n## Steps\n\n1. Install chat",
          status: "proposed",
          submittedAt: 2,
        },
      ],
    });
    render(<SetupWizard checkout={context(state)} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Review the plan",
    );
    expect(
      screen
        .getByRole("button", { name: /^Steps/ })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    expect(screen.getByText("Install chat")).toBeDefined();
    expect(screen.queryByText("Next.js")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /What I found/ }));
    expect(screen.getByText("Next.js")).toBeDefined();
    expect(screen.queryByText("Install chat")).toBeNull();
    const note = screen.getByPlaceholderText(
      "Add a note, or leave it empty to install as proposed.",
    );
    fireEvent.change(note, { target: { value: "Use Anthropic." } });
    expect(footer().getByRole("button", { name: "Send" })).toBeDefined();
    fireEvent.change(note, { target: { value: "" } });
    fireEvent.click(footer().getByRole("button", { name: "Install" }));
    await waitFor(() =>
      expect(commands["checkout/plan"]).toHaveBeenCalledWith({
        decision: "approve",
        id: "test",
        revision: 1,
      }),
    );
  });

  it("steps back through earlier pages and forward again to the live one", () => {
    const state = connected({
      status: "installing",
      plans: [
        {
          revision: 1,
          markdown: "Install chat",
          status: "approved",
          submittedAt: 2,
          decidedAt: 3,
        },
      ],
      steps: [
        { id: "s1", title: "Add the route", status: "active", createdAt: 4 },
      ],
    });
    const { rerender } = render(<SetupWizard checkout={context(state)} />);
    const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
    expect(heading()).toBe("Installing");
    expect(footer().getByRole("button", { name: "Next" })).toHaveProperty(
      "disabled",
      true,
    );

    fireEvent.click(footer().getByRole("button", { name: "Back" }));
    expect(heading()).toBe("The plan");
    expect(screen.getByText("Install chat")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Install" })).toBeNull();

    // The plan is the first page; nothing came before the agent's work.
    expect(footer().getByRole("button", { name: "Back" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.click(footer().getByRole("button", { name: "Next" }));
    expect(heading()).toBe("Installing");
    expect(commands["checkout/plan"]).not.toHaveBeenCalled();

    fireEvent.click(footer().getByRole("button", { name: "Back" }));
    expect(heading()).toBe("The plan");
    rerender(
      <SetupWizard
        checkout={context({
          ...state,
          inputs: [
            {
              id: "q2",
              prompt: "Which port?",
              kind: "text",
              phase: "installing",
              optional: false,
              status: "open",
              createdAt: 5,
            },
          ],
        })}
      />,
    );
    expect(heading()).toBe("Which port?");
  });

  it("retains the selected entry point after a persisted snapshot and back navigation", () => {
    const chosen: Checkout.Input = {
      id: "entry",
      kind: "entry-point",
      phase: "planning",
      prompt: "Where should report help open?",
      options: [
        {
          id: "report-sidebar",
          label: "Beside the report",
          description: "Keep report charts visible",
          entryPoint: {
            formFactor: "sidebar",
            placement: "Report workspace",
            trigger: "Ask in toolbar",
          },
        },
      ],
      status: "answered",
      optional: false,
      answer: "report-sidebar",
      createdAt: 1,
      answeredAt: 2,
    };
    const state = connected({
      status: "planning",
      inputs: [
        chosen,
        {
          id: "next",
          kind: "text",
          phase: "planning",
          prompt: "Which route?",
          optional: false,
          status: "open",
          createdAt: 3,
        },
      ],
    });
    const { unmount } = render(<SetupWizard checkout={context(state)} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Which route?",
    );
    fireEvent.click(footer().getByRole("button", { name: "Back" }));
    expect(
      screen.getByText("Beside the report · Report workspace · Ask in toolbar"),
    ).toBeDefined();
    fireEvent.click(footer().getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Which route?",
    );
    unmount();
    render(
      <SetupWizard
        checkout={context(JSON.parse(JSON.stringify(state)) as Checkout.State)}
      />,
    );
    fireEvent.click(footer().getByRole("button", { name: "Back" }));
    expect(
      screen.getByText("Beside the report · Report workspace · Ask in toolbar"),
    ).toBeDefined();
    expect(commands["checkout/answer"]).not.toHaveBeenCalled();
  });

  it("steps back from a question to the answers already given", () => {
    const state = connected({
      status: "planning",
      inputs: [
        {
          id: "q1",
          prompt: "Which project?",
          kind: "text",
          phase: "planning",
          optional: false,
          status: "answered",
          answer: "/srv/app",
          note: "the monorepo root",
          createdAt: 2,
          answeredAt: 3,
        },
        {
          id: "q2",
          prompt: "Which framework?",
          kind: "choice",
          phase: "planning",
          options: [
            {
              id: "ai-sdk",
              label: "Vercel AI SDK",
              variants: [{ id: "typescript", label: "TypeScript" }],
            },
          ],
          optional: false,
          status: "answered",
          answer: "ai-sdk:typescript",
          createdAt: 4,
          answeredAt: 5,
        },
        {
          id: "q3",
          prompt: "Which port?",
          kind: "text",
          phase: "planning",
          optional: true,
          status: "open",
          createdAt: 6,
        },
      ],
    });
    render(<SetupWizard checkout={context(state)} />);
    const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
    expect(heading()).toBe("Which port?");
    fireEvent.click(footer().getByRole("button", { name: "Back" }));
    expect(heading()).toBe("Your answer");
    expect(screen.getByText("Which framework?")).toBeDefined();
    expect(screen.getByText("Vercel AI SDK · TypeScript")).toBeDefined();
    fireEvent.click(footer().getByRole("button", { name: "Back" }));
    expect(screen.getByText("/srv/app")).toBeDefined();
    expect(screen.getByText("Note: the monorepo root")).toBeDefined();
    expect(footer().getByRole("button", { name: "Back" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.click(footer().getByRole("button", { name: "Next" }));
    fireEvent.click(footer().getByRole("button", { name: "Next" }));
    expect(heading()).toBe("Which port?");
  });

  it("ends with a Finish button once the setup is done", () => {
    render(
      <SetupWizard checkout={context(connected({ status: "done" }), false)} />,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Setup complete",
    );
    expect(footer().getByRole("button", { name: "Finish" })).toHaveProperty(
      "disabled",
      false,
    );
    expect(footer().getByRole("button", { name: "Cancel" })).toHaveProperty(
      "disabled",
      true,
    );
  });
});

describe("SetupWizard messages", () => {
  const openMessages = () =>
    fireEvent.click(screen.getByRole("button", { name: /^Messages\./ }));

  it("opens the exchange from the footer avatar, without the lines the session writes for closed steps", async () => {
    const state = connected({
      status: "installing",
      steps: [
        { id: "s1", title: "Add the route", status: "done", createdAt: 4 },
        { id: "s2", title: "Add the thread", status: "active", createdAt: 5 },
      ],
      log: [
        {
          id: "l1",
          role: "agent",
          phase: "installing",
          stepId: "s1",
          at: 6,
          text: "Completed: Add the route\n\nRoute added",
        },
        {
          id: "l2",
          role: "user",
          phase: "installing",
          at: 7,
          text: "Use pnpm",
        },
        {
          id: "l3",
          role: "agent",
          phase: "installing",
          stepId: "s2",
          at: 8,
          text: "Switching to pnpm.",
        },
      ],
    });
    render(<SetupWizard checkout={context(state)} />);
    expect(screen.queryByRole("log", { name: "Messages" })).toBeNull();
    expect(
      screen.queryByRole("textbox", { name: "Message your agent" }),
    ).toBeNull();
    openMessages();
    const log = await screen.findByRole("log", { name: "Messages" });
    expect(log.textContent).toContain("You: Use pnpm");
    expect(log.textContent).toContain("Claude Code: Switching to pnpm.");
    expect(log.textContent).not.toContain("Completed: Add the route");
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("textbox", { name: "Message your agent" }),
      ),
    );
  });

  it("counts the agent's replies that arrived while the messages were closed", async () => {
    const entry = (id: string, at: number, text: string) =>
      ({ id, role: "agent", phase: "installing", at, text }) as const;
    const { rerender } = render(
      <SetupWizard
        checkout={context(
          connected({ status: "installing", log: [entry("l1", 5, "Hi")] }),
        )}
      />,
    );
    const name = () => screen.getByTestId("agent-indicator").textContent;
    expect(name()).toBe("Messages. Claude Code is working.");
    rerender(
      <SetupWizard
        checkout={context(
          connected({
            status: "installing",
            log: [entry("l1", 5, "Hi"), entry("l2", 6, "Switching to pnpm.")],
          }),
        )}
      />,
    );
    expect(name()).toBe("1Messages. Claude Code is working. 1 unread.");
    openMessages();
    await screen.findByRole("log");
    expect(name()).toBe("Messages. Claude Code is working.");
  });

  it("badges a reply to the user, and a line posted while nothing else waits, but not chatter beside an open input", async () => {
    const entry = (
      id: string,
      role: "agent" | "user",
      at: number,
      text: string,
    ) => ({ id, role, phase: "installing", at, text }) as const;
    const input: Checkout.Input = {
      id: "i1",
      phase: "installing",
      kind: "text",
      prompt: "Which port?",
      optional: false,
      status: "open",
      createdAt: 6,
    };
    const first = entry("l1", "agent", 5, "Hi");
    const view = (log: Checkout.LogEntry[], inputs: Checkout.Input[] = []) => (
      <SetupWizard
        checkout={context(connected({ status: "installing", log, inputs }))}
      />
    );
    const { rerender } = render(view([first]));
    const name = () => screen.getByTestId("agent-indicator").textContent;
    rerender(
      view([first, entry("l2", "agent", 7, "Checking ports.")], [input]),
    );
    expect(name()).toBe("Messages. Claude Code needs you.");
    rerender(
      view(
        [
          first,
          entry("l2", "agent", 7, "Checking ports."),
          entry("l3", "user", 8, "Use 4000"),
          entry("l4", "agent", 9, "Switching to 4000."),
        ],
        [input],
      ),
    );
    expect(name()).toBe("1Messages. Claude Code needs you. 1 unread.");
    openMessages();
    await screen.findByRole("log");
    expect(name()).toBe("Messages. Claude Code needs you.");
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    rerender(
      view(
        [
          first,
          entry("l2", "agent", 7, "Checking ports."),
          entry("l3", "user", 8, "Use 4000"),
          entry("l4", "agent", 9, "Switching to 4000."),
          entry("l5", "agent", 11, "Done with the port."),
        ],
        [{ ...input, status: "answered", answer: "4000", answeredAt: 10 }],
      ),
    );
    await waitFor(() =>
      expect(name()).toBe("1Messages. Claude Code is working. 1 unread."),
    );
  });

  it("swaps the exploring title's verb while the agent works, holds it while the agent is away, and keeps the accessible name", () => {
    const heading = () =>
      screen.getByRole("heading", { level: 1, hidden: true });
    const verb = () => heading().querySelector("[aria-hidden]")!.textContent;
    vi.useFakeTimers();
    const { rerender } = render(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), true, {
          id: "exploring-title",
        })}
      />,
    );
    expect(verb()).toBe("Exploring");
    expect(heading().querySelector(".sr-only")!.textContent).toBe("Exploring");
    expect(heading().textContent).toContain(" your project");
    act(() => vi.advanceTimersByTime(2400));
    expect(verb()).toBe("Reading");
    act(() => vi.advanceTimersByTime(2400));
    expect(verb()).toBe("Mapping");
    expect(heading().querySelector(".sr-only")!.textContent).toBe("Exploring");
    rerender(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), false, {
          id: "exploring-title",
        })}
      />,
    );
    act(() => vi.advanceTimersByTime(5000));
    expect(verb()).toBe("Mapping");
    vi.useRealTimers();
  });

  it("cycles the exploring verbs back to the first", () => {
    vi.useFakeTimers();
    render(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), true, {
          id: "exploring-cycle",
        })}
      />,
    );
    const verb = () =>
      screen.getByRole("heading", { level: 1 }).querySelector("[aria-hidden]")!
        .textContent;
    const seen = new Set<string>();
    for (let swap = 0; swap < 7; swap++) {
      seen.add(verb()!);
      act(() => vi.advanceTimersByTime(2400));
    }
    expect(seen.size).toBe(7);
    expect(verb()).toBe("Exploring");
    vi.useRealTimers();
  });

  it("keeps the exploring title still under reduced motion", () => {
    reducedMotion = true;
    vi.useFakeTimers();
    render(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), true, {
          id: "exploring-title",
        })}
      />,
    );
    act(() => vi.advanceTimersByTime(5000));
    expect(
      screen.getByRole("heading", { level: 1 }).querySelector("[aria-hidden]")!
        .textContent,
    ).toBe("Exploring");
    vi.useRealTimers();
  });

  it("fills the exploring bar with time and holds it while the agent is away", () => {
    const bar = () =>
      screen.getByRole("progressbar", { name: "Exploring", hidden: true });
    vi.useFakeTimers();
    const { rerender } = render(
      <SetupWizard checkout={context(connected({ status: "planning" }))} />,
    );
    const start = Number(bar().getAttribute("aria-valuenow"));
    act(() => vi.advanceTimersByTime(5_000));
    const filled = Number(bar().getAttribute("aria-valuenow"));
    expect(filled).toBeGreaterThan(start);
    expect(filled).toBeLessThan(90);
    rerender(
      <SetupWizard
        checkout={context(connected({ status: "planning" }), false)}
      />,
    );
    act(() => vi.advanceTimersByTime(5_000));
    expect(Number(bar().getAttribute("aria-valuenow"))).toBe(filled);
    expect(bar().getAttribute("aria-valuetext")).toBe("Waiting for the agent");
    vi.useRealTimers();
  });
});

describe("SetupWizard analytics", () => {
  it("tracks each step once as the live page moves on, with its place and the time spent on the one before", () => {
    const events = captureEvents();
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
    const { rerender } = render(
      <SetupWizard checkout={context(initialCheckoutState(), false)} />,
    );
    const waiting = { step: "connect", step_index: 0, first_view: true };
    expect(events("setup_step_viewed")).toEqual([waiting]);
    rerender(<SetupWizard checkout={context(initialCheckoutState(), false)} />);
    expect(events("setup_step_viewed")).toEqual([waiting]);
    now.mockReturnValue(4_500);
    rerender(
      <SetupWizard checkout={context(connected({ status: "planning" }))} />,
    );
    expect(events("setup_step_viewed")).toEqual([
      waiting,
      {
        step: "working",
        step_index: 0,
        ms_on_previous_step: 3_500,
        first_view: true,
      },
    ]);
    now.mockRestore();
  });

  it("marks a page the setup already showed in another tab or before a reload as not its first view", () => {
    const events = captureEvents();
    const state = connected({ status: "planning" });
    render(<SetupWizard checkout={context(state)} />);
    cleanup();
    render(<SetupWizard checkout={context(state)} />);
    expect(events("setup_step_viewed").map((view) => view.first_view)).toEqual([
      true,
      false,
    ]);
  });

  it("tracks the connection dropping once per setup and step, however often it drops, with the step it happened on", () => {
    const events = captureEvents();
    const state = connected({ status: "planning" });
    const { rerender } = render(<SetupWizard checkout={context(state)} />);
    expect(events("setup_error")).toEqual([]);
    const degraded = {
      ...context(state),
      degraded: true,
      connection: {
        status: "retrying",
        attempt: 1,
        reconnect: () => {},
      } as unknown as CheckoutContextValue["connection"],
    };
    rerender(<SetupWizard checkout={degraded} />);
    rerender(<SetupWizard checkout={degraded} />);
    // A laptop that sleeps and wakes with the page open drops the connection every time.
    rerender(<SetupWizard checkout={context(state)} />);
    rerender(<SetupWizard checkout={degraded} />);
    expect(events("setup_error")).toEqual([
      { reason: "connection_lost", step: "working", agent_kind: "claude" },
    ]);
  });

  it("tracks the agent going quiet mid-setup as an error", () => {
    const events = captureEvents();
    const live = connected({ status: "planning" });
    const { rerender } = render(<SetupWizard checkout={context(live)} />);
    const quiet = connected({
      status: "planning",
      agent: {
        ...live.agent,
        connected: false,
        lastSeenAt: 1,
      },
    });
    rerender(<SetupWizard checkout={context(quiet, false)} />);
    expect(events("setup_error")).toEqual([
      { reason: "agent_disconnected", step: "working", agent_kind: "claude" },
    ]);
  });

  it("does not track an agent that left after proposing to finish as an error", () => {
    const events = captureEvents();
    const state = connected({
      status: "installing",
      completion: { proposedAt: 5 },
    });
    render(<SetupWizard checkout={context(state, false)} />);
    expect(events("setup_error")).toEqual([]);
  });

  it("reports an agent kind it has no name for as other", () => {
    const events = captureEvents();
    const live = connected({ status: "planning" });
    const { rerender } = render(<SetupWizard checkout={context(live)} />);
    const quiet = connected({
      status: "planning",
      agent: { ...live.agent, kind: "some-new-agent" },
    });
    rerender(<SetupWizard checkout={context(quiet, false)} />);
    expect(events("setup_error")).toEqual([
      { reason: "agent_disconnected", step: "working", agent_kind: "other" },
    ]);
  });

  it("tracks the agent connecting once, not every render while it stays connected", () => {
    const events = captureEvents();
    const { rerender } = render(
      <SetupWizard checkout={context(initialCheckoutState(), false)} />,
    );
    expect(events("setup_agent_connected")).toEqual([]);
    rerender(
      <SetupWizard checkout={context(connected({ status: "planning" }))} />,
    );
    rerender(
      <SetupWizard checkout={context(connected({ status: "planning" }))} />,
    );
    expect(events("setup_agent_connected")).toEqual([
      { product_count: 0, default_products: false, agent_kind: "claude" },
    ]);
  });

  it("tells a setup the bare prompt started from one a product's prompt started", () => {
    const events = captureEvents();
    for (const products of [["assistant-ui"], ["assistant-ui", "tool-ui"]]) {
      const { rerender } = render(
        <SetupWizard
          checkout={context(initialCheckoutState(), false, {
            id: products.join("+"),
          })}
        />,
      );
      rerender(
        <SetupWizard
          checkout={context(
            connected({
              status: "planning",
              products: products.map((slug) => ({ slug, name: slug })),
            }),
            true,
            { id: products.join("+") },
          )}
        />,
      );
      cleanup();
    }
    expect(events("setup_agent_connected")).toEqual([
      { product_count: 1, default_products: true, agent_kind: "claude" },
      { product_count: 2, default_products: false, agent_kind: "claude" },
    ]);
  });

  it("tracks the agent connecting once per setup, not again in a later tab", () => {
    const events = captureEvents();
    const { rerender } = render(
      <SetupWizard checkout={context(initialCheckoutState(), false)} />,
    );
    rerender(
      <SetupWizard checkout={context(connected({ status: "planning" }))} />,
    );
    cleanup();
    const later = render(
      <SetupWizard checkout={context(initialCheckoutState(), false)} />,
    );
    later.rerender(
      <SetupWizard checkout={context(connected({ status: "planning" }))} />,
    );
    expect(events("setup_agent_connected")).toHaveLength(1);
  });

  it("tracks the install finishing once the agent proposes to finish, before anyone closes the setup", () => {
    const events = captureEvents();
    const installing = connected({
      status: "installing",
      steps: [
        { id: "s1", title: "Install", status: "active", createdAt: 4 },
        { id: "s2", title: "Add the route", status: "pending", createdAt: 5 },
      ],
    });
    const { rerender } = render(<SetupWizard checkout={context(installing)} />);
    expect(events("setup_install_finished")).toEqual([]);
    const proposed = connected({
      ...installing,
      steps: installing.steps.map((entry) => ({ ...entry, status: "done" })),
      completion: { proposedAt: 6, preview: "http://localhost:3000/" },
    });
    rerender(<SetupWizard checkout={context(proposed)} />);
    rerender(<SetupWizard checkout={context(proposed)} />);
    rerender(
      <SetupWizard
        checkout={context({ ...proposed, status: "done" }, false)}
      />,
    );
    expect(events("setup_install_finished")).toEqual([
      { steps: 2, preview: true, agent_kind: "claude" },
    ]);
  });

  it("tracks Finish as the setup closing, before the page lets go of the session", async () => {
    const events = captureEvents();
    finishCheckout.mockClear();
    let closedBeforeExit: unknown[] | undefined;
    finishCheckout.mockImplementation(() => {
      closedBeforeExit = events("setup_closed");
    });
    render(
      <SetupWizard
        checkout={context(
          connected({ status: "installing", completion: { proposedAt: 5 } }),
        )}
      />,
    );
    fireEvent.click(footer().getByRole("button", { name: "Finish" }));
    await waitFor(() => expect(finishCheckout).toHaveBeenCalledOnce());
    expect(closedBeforeExit).toEqual([undefined]);
    expect(events("setup_closed")).toEqual([undefined]);
    finishCheckout.mockReset();
  });

  it("tracks a setup closed from elsewhere once, when the page sees it done", () => {
    const events = captureEvents();
    const proposed = connected({
      status: "installing",
      completion: { proposedAt: 5 },
    });
    const { rerender } = render(<SetupWizard checkout={context(proposed)} />);
    expect(events("setup_closed")).toEqual([]);
    rerender(
      <SetupWizard checkout={context({ ...proposed, status: "done" })} />,
    );
    rerender(
      <SetupWizard checkout={context({ ...proposed, status: "done" })} />,
    );
    expect(events("setup_closed")).toEqual([undefined]);
  });

  it("tracks a cancellation only once End setup is confirmed", async () => {
    const events = captureEvents();
    render(
      <SetupWizard checkout={context(connected({ status: "planning" }))} />,
    );
    fireEvent.click(footer().getByRole("button", { name: "Cancel" }));
    expect(events("setup_cancelled")).toEqual([]);
    fireEvent.click(await screen.findByRole("button", { name: "End setup" }));
    await waitFor(() => expect(abandonCheckout).toHaveBeenCalled());
    expect(events("setup_cancelled")).toEqual([undefined]);
  });
});
