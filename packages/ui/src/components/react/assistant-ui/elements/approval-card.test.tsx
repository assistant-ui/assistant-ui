import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApprovalCard } from "./approval-card";

afterEach(cleanup);

const cardProps = {
  state: "request" as const,
  title: "Publish the release",
  subtitle: "Needs your approval",
};

describe("ApprovalCard", () => {
  it("focuses the receipt after the focused answer settles", () => {
    function Card() {
      const [state, setState] = useState<"request" | "running">("request");
      return (
        <ApprovalCard
          {...cardProps}
          state={state}
          onAllowOnce={() => setState("running")}
        />
      );
    }

    render(<Card />);
    const answer = screen.getByRole("button", { name: "Allow once" });
    answer.focus();
    fireEvent.click(answer);

    expect(document.activeElement).toBe(screen.getByRole("status"));
  });

  it("uses custom action labels", () => {
    const decisions: string[] = [];
    render(
      <ApprovalCard
        {...cardProps}
        allowOnceLabel="Publish now"
        alwaysAllowLabel="Always publish"
        denyLabel="Keep as draft"
        onAllowOnce={() => decisions.push("once")}
        onAlwaysAllow={() => decisions.push("always")}
        onDeny={() => decisions.push("deny")}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Publish now" }));
    expect(decisions).toEqual(["once"]);
    fireEvent.click(screen.getByRole("button", { name: "Always publish" }));
    expect(decisions).toEqual(["once", "always"]);
    fireEvent.click(screen.getByRole("button", { name: "Keep as draft" }));
    expect(decisions).toEqual(["once", "always", "deny"]);
  });

  it("omits the command field when no command is supplied", () => {
    const { container, rerender } = render(
      <ApprovalCard {...cardProps} command="npm publish" />,
    );
    expect(screen.getByText("npm publish")).toBeTruthy();

    rerender(<ApprovalCard {...cardProps} />);
    expect(screen.queryByText("npm publish")).toBeNull();
    expect(container.querySelector(".font-mono")).toBeNull();
  });

  it("renders details as definition pairs", () => {
    const { container } = render(
      <ApprovalCard
        {...cardProps}
        details={[
          { label: "Records", value: "12 selected" },
          { label: "Scope", value: "Archived conversations" },
        ]}
      />,
    );

    expect(
      [...container.querySelectorAll("dt")].map((node) => node.textContent),
    ).toEqual(["Records", "Scope"]);
    expect(
      [...container.querySelectorAll("dd")].map((node) => node.textContent),
    ).toEqual(["12 selected", "Archived conversations"]);
  });

  it("marks destructive actions with its variant", () => {
    render(<ApprovalCard {...cardProps} variant="destructive" />);

    expect(screen.getByRole("group").getAttribute("data-variant")).toBe(
      "destructive",
    );
  });

  it("never denies on Escape, even with a request open and a denial handler present", () => {
    const onDeny = vi.fn();
    render(<ApprovalCard {...cardProps} onDeny={onDeny} />);

    const deny = screen.getByRole("button", { name: "Deny" });
    fireEvent.keyDown(screen.getByRole("group"), { key: "Escape" });
    deny.focus();
    fireEvent.keyDown(deny, { key: "Escape" });

    expect(onDeny).not.toHaveBeenCalled();
    fireEvent.click(deny);
    expect(onDeny).toHaveBeenCalledOnce();
  });

  it("announces receipt text and allows it to be overridden", () => {
    const { rerender } = render(<ApprovalCard {...cardProps} state="done" />);

    expect(screen.getByRole("status").textContent).toContain("Finished");

    rerender(
      <ApprovalCard
        {...cardProps}
        state="denied"
        statusLabel="Deletion was declined"
      />,
    );
    expect(screen.getByRole("status").textContent).toContain(
      "Deletion was declined",
    );
  });

  it("labels the group with its title and describes it with the summary", () => {
    render(
      <ApprovalCard
        {...cardProps}
        description="This publishes the current release to every production region."
      />,
    );

    const group = screen.getByRole("group", { name: "Publish the release" });
    const description = screen.getByText(
      "This publishes the current release to every production region.",
    );
    expect(group.getAttribute("aria-describedby")).toBe(description.id);
  });
});
