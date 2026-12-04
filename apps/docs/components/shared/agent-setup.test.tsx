// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AgentSetup } from "./agent-setup";

const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@vercel/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vercel/analytics")>()),
  track,
}));

afterEach(() => {
  cleanup();
});

describe("agent setup banner", () => {
  it("copies the setup prompt for the page's product", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<AgentSetup product="elements/thread-list" />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Copy the setup prompt for your agent",
      }),
    );
    expect(writeText).toHaveBeenCalledWith(
      "install and set up assistant-ui with `npx assistant-ui@latest setup --products elements/thread-list`",
    );
    await waitFor(() =>
      expect(track).toHaveBeenCalledWith("prompt_copied", {
        page: "docs",
        section: "agent_setup",
      }),
    );
  });

  it("copies the default setup prompt for assistant-ui itself", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<AgentSetup product="assistant-ui" prominent />);
    expect(
      screen.getByText("Install assistant-ui with your coding agent"),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Copy the setup prompt for your agent",
      }),
    );
    expect(writeText).toHaveBeenCalledWith(
      "install and set up assistant-ui with `npx assistant-ui@latest setup`",
    );
    await waitFor(() =>
      expect(track).toHaveBeenCalledWith("prompt_copied", {
        page: "docs",
        section: "agent_setup",
      }),
    );
  });

  it("renders a guide's Setup section with the page URL as the prompt", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<AgentSetup product="guides/attachments" section />);
    expect(screen.getByText("Ask your coding agent:")).toBeTruthy();
    expect(screen.queryByText(/You can also use your coding agent/)).toBeNull();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Copy the setup prompt for your agent",
      }),
    );
    expect(writeText).toHaveBeenCalledWith(
      "set up https://www.assistant-ui.com/docs/guides/attachments",
    );
    await waitFor(() =>
      expect(track).toHaveBeenCalledWith("prompt_copied", {
        page: "docs",
        section: "guide_setup",
      }),
    );
    expect(
      screen.getByRole("button", { name: "More ways to install" }),
    ).toBeTruthy();
  });

  it("renders nothing for an unknown product", () => {
    const { container } = render(<AgentSetup product="nope" />);
    expect(container.innerHTML).toBe("");
  });
});
