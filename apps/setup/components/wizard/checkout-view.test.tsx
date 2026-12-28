// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CheckoutView } from "./checkout-view";
import {
  currentPlan,
  initialCheckoutState,
  openInputs,
  planNeedsReview,
  stepProgress,
  type Checkout,
} from "@/lib/checkout/protocol";
import type { CheckoutContextValue } from "@/components/checkout-provider";
import {
  endCheckout,
  getCheckoutSession,
  joinAgentLink,
  type CheckoutSession,
} from "@/lib/checkout/session-store";

vi.mock("./agent-link-confirm", () => ({
  AgentLinkConfirm: ({
    link,
    onConnect,
    onCancel,
  }: {
    link: string;
    onConnect: () => void;
    onCancel: () => void;
  }) => (
    <div>
      <p>Confirm {link}</p>
      <button onClick={onConnect}>Connect</button>
      <button onClick={onCancel}>Cancel</button>
    </div>
  ),
}));

vi.mock("@/components/checkout-provider", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/checkout-provider")>()),
  useCheckout: () =>
    getCheckoutSession()?.id === session.id ? checkout : null,
  useCheckoutFailed: () => false,
}));

Element.prototype.scrollIntoView = vi.fn();

const session: CheckoutSession = {
  id: "testSetup123",
  products: ["assistant-ui"],
  startedAt: 1,
  link: "testLink1234",
};

const state: Checkout.State = {
  ...initialCheckoutState(),
  id: session.id,
  status: "done",
  createdAt: 1,
  agent: {
    ...initialCheckoutState().agent,
    lastSeenAt: 1,
    connected: true,
    kind: "claude",
  },
  steps: [{ id: "s1", title: "Install", status: "done", createdAt: 1 }],
};

const checkout: CheckoutContextValue = {
  state,
  session,
  url: "http://localhost/test",
  degraded: false,
  agentPresent: true,
  openInputs: openInputs(state),
  plan: currentPlan(state),
  planPending: planNeedsReview(state),
  progress: stepProgress(state),
  attentionKey: "",
  connection: {} as CheckoutContextValue["connection"],
  commands: {} as CheckoutContextValue["commands"],
};

afterEach(() => {
  cleanup();
  endCheckout();
  window.history.replaceState(null, "", "/");
  sessionStorage.clear();
  localStorage.clear();
});

describe("CheckoutView", () => {
  it("asks before joining the setup a link opened, and joins only on Connect", () => {
    window.history.replaceState(
      null,
      "",
      "/#link=abcdEFGH1234&setup=zyxw9876ABCD",
    );
    render(<CheckoutView />);
    expect(window.location.hash).toBe("");
    expect(screen.getByText("Confirm abcdEFGH1234")).toBeTruthy();
    expect(getCheckoutSession()).toBeNull();
    expect(localStorage.getItem("aui-setup-session")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Connect" }));
    expect(getCheckoutSession()).toMatchObject({
      id: "zyxw9876ABCD",
      link: "abcdEFGH1234",
    });
    expect(screen.queryByText("Confirm abcdEFGH1234")).toBeNull();
  });

  it("reports the agent's link as shown once per setup, however often the page reloads on it", () => {
    const capture = vi.fn();
    window.posthog = { capture };
    for (let load = 0; load < 2; load++) {
      window.history.replaceState(
        null,
        "",
        "/#link=abcdEFGH1234&setup=zyxw9876ABCD",
      );
      render(<CheckoutView />);
      cleanup();
    }
    expect(capture.mock.calls).toEqual([["setup_link_shown", undefined]]);
    delete window.posthog;
  });

  it("drops a link the user cancels without joining it", () => {
    window.history.replaceState(null, "", "/#link=abcdEFGH1234");
    render(<CheckoutView />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(getCheckoutSession()).toBeNull();
    expect(screen.queryByText("Confirm abcdEFGH1234")).toBeNull();
    expect(sessionStorage.getItem("aui-agent-link-pending")).toBeNull();
  });

  it("returns to the start once a finished setup is closed", () => {
    joinAgentLink(session.link, session.id);
    render(<CheckoutView />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Setup complete",
    );
    fireEvent.click(
      within(screen.getByRole("contentinfo")).getByRole("button", {
        name: "Finish",
      }),
    );
    expect(getCheckoutSession()).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Set up assistant-ui with your coding agent",
    );
  });

  it("shows the empty state when the session ends elsewhere", () => {
    joinAgentLink(session.link, session.id);
    render(<CheckoutView />);
    act(() => endCheckout());
    expect(
      screen.getByRole("heading", {
        name: "Set up assistant-ui with your coding agent",
      }),
    ).toBeDefined();
  });
});
