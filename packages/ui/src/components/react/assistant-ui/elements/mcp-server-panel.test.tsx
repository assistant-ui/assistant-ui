import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { McpServerPanel, type McpServer } from "./mcp-server-panel";

afterEach(cleanup);

describe("McpServerPanel", () => {
  it("shows tool count for connected servers and visible status labels for unavailable servers", () => {
    const servers: readonly McpServer[] = [
      {
        id: "github",
        name: "github-mcp",
        transport: "streamable-http",
        status: "connected",
        tools: ["list_issues", "create_pr"],
      },
      {
        id: "empty-connected",
        name: "empty-mcp",
        transport: "stdio",
        status: "connected",
        tools: [],
      },
      {
        id: "linear",
        name: "linear",
        transport: "sse",
        status: "needs-auth",
        tools: [],
      },
      {
        id: "postgres",
        name: "postgres",
        transport: "stdio",
        status: "failed",
        tools: [],
      },
      {
        id: "slack",
        name: "slack",
        transport: "sse",
        status: "connecting",
        tools: [],
      },
    ];

    render(<McpServerPanel servers={servers} onToggle={() => {}} />);

    expect(screen.getByText("2 of 5 connected")).toBeTruthy();

    const githubRow = screen.getByRole("button", { name: /github-mcp/ });
    expect(githubRow.textContent).toContain("2 tools");
    expect(githubRow.querySelector(".sr-only")?.textContent).toBe("connected");

    const emptyRow = screen.getByRole("button", { name: /empty-mcp/ });
    expect(emptyRow.textContent).toContain("0 tools");
    expect(emptyRow.querySelector(".sr-only")?.textContent).toBe("connected");

    const linearRow = screen.getByRole("button", { name: /linear/ });
    expect(linearRow.textContent).not.toContain("0 tools");
    expect(linearRow.textContent).toContain("needs auth");
    expect(linearRow.querySelector(".sr-only")).toBeNull();
    expect(screen.getByText("needs auth").className).not.toContain("sr-only");

    const postgresRow = screen.getByRole("button", { name: /postgres/ });
    expect(postgresRow.textContent).not.toContain("0 tools");
    expect(postgresRow.textContent).toContain("failed");
    expect(postgresRow.querySelector(".sr-only")).toBeNull();
    expect(screen.getByText("failed").className).not.toContain("sr-only");

    const slackRow = screen.getByRole("button", { name: /slack/ });
    expect(slackRow.textContent).not.toContain("0 tools");
    expect(slackRow.textContent).toContain("connecting");
    expect(slackRow.querySelector(".sr-only")).toBeNull();
    expect(screen.getByText("connecting").className).not.toContain("sr-only");
  });
});
