// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import type { SessionState } from "@/lib/session";

const mocks = vi.hoisted(() => ({
  session: { status: "loading" } as SessionState,
  pathname: "/",
  trackDemoSignInClick: vi.fn(),
  resetAnalyticsUser: vi.fn(),
}));

vi.mock("@/lib/analytics-identity", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/analytics-identity")>()),
  trackDemoSignInClick: mocks.trackDemoSignInClick,
  resetAnalyticsUser: mocks.resetAnalyticsUser,
}));

vi.mock("@/lib/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/session")>()),
  useSession: () => mocks.session,
}));

vi.mock("@farm.js/core/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

import { SidebarAccount } from "./account";

afterEach(() => {
  cleanup();
});

describe("SidebarAccount", () => {
  it("offers nothing when the deployment carries no accounts config", () => {
    mocks.session = { status: "disabled" };
    const { container } = render(<SidebarAccount />);

    expect(container.innerHTML).toBe("");
  });

  it("shows a placeholder without actions while the session resolves", () => {
    mocks.session = { status: "loading" };
    const { container } = render(<SidebarAccount />);

    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("tracks an anonymous sign-in and returns the visitor to the same page", () => {
    mocks.session = { status: "anonymous" };
    mocks.pathname = "/docs/getting-started";
    render(<SidebarAccount />);

    const link = screen.getByRole("link", { name: "Sign in" });
    expect(link.getAttribute("href")).toBe(
      "/api/auth/login?return=%2Fdocs%2Fgetting-started",
    );
    expect(mocks.trackDemoSignInClick).not.toHaveBeenCalled();

    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(link);

    expect(mocks.trackDemoSignInClick).toHaveBeenCalledExactlyOnceWith(
      "sidebar",
    );
  });

  it("names the signed-in visitor by initials and forgets their analytics identity before signing out", async () => {
    const submit = vi
      .spyOn(HTMLFormElement.prototype, "submit")
      .mockImplementation(() => {});
    onTestFinished(() => submit.mockRestore());
    mocks.session = {
      status: "signed-in",
      cloudHistory: false,
      user: {
        analyticsId: "user_1",
        name: "Harry Yep",
        email: "harry@assistant-ui.com",
        image: null,
      },
    };
    render(<SidebarAccount />);

    const trigger = screen.getByRole("button", { name: "Account" });
    expect(trigger.textContent).toContain("Harry Yep");
    expect(trigger.textContent).toContain("HY");
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();

    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    expect(mocks.resetAnalyticsUser).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledOnce();
    expect(mocks.resetAnalyticsUser.mock.invocationCallOrder[0]).toBeLessThan(
      submit.mock.invocationCallOrder[0]!,
    );
  });
});
