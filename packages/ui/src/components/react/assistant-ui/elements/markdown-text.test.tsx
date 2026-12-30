import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { MarkdownTextPrimitiveProps } from "@assistant-ui/react-markdown";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  components: undefined as MarkdownTextPrimitiveProps["components"],
  messagePartText: {
    type: "text",
    text: "```tsx\nconst answer = 42;\n```",
    status: { type: "complete" },
  },
}));

vi.mock("@assistant-ui/react", async (importOriginal) => {
  const original = await importOriginal<typeof import("@assistant-ui/react")>();
  return {
    ...original,
    useMessagePartText: () => mocks.messagePartText,
    INTERNAL: {
      ...original.INTERNAL,
      useSmooth: (part: { text: string }) => part,
      useSmoothStatus: () => ({ type: "complete" }),
      withSmoothContextProvider: (component: ComponentType) => component,
    },
  };
});

vi.mock("@assistant-ui/react-markdown", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@assistant-ui/react-markdown")>();
  return {
    ...original,
    MarkdownTextPrimitive: (props: MarkdownTextPrimitiveProps) => {
      mocks.components = props.components;
      return <original.MarkdownTextPrimitive {...props} />;
    },
  };
});

import { MarkdownText } from "./markdown-text";

afterEach(() => {
  cleanup();
  mocks.components = undefined;
});

describe("MarkdownText component overrides", () => {
  it("memoizes a syntax highlighter override while keeping the kit code header", () => {
    const SyntaxHighlighter = vi.fn(({ code }: { code: string }) => (
      <div data-testid="syntax-highlighter">{code}</div>
    ));

    render(<MarkdownText components={{ SyntaxHighlighter }} />);

    expect(screen.getByTestId("syntax-highlighter").textContent).toBe(
      "const answer = 42;\n",
    );
    expect(
      screen.getByText("tsx").closest(".aui-code-header-root"),
    ).not.toBeNull();
    expect(SyntaxHighlighter).toHaveBeenCalledOnce();
    expect(mocks.components?.SyntaxHighlighter).not.toBe(SyntaxHighlighter);
  });

  it("keeps the composed map referentially stable across equal inline overrides", () => {
    const SyntaxHighlighter = ({ code }: { code: string }) => (
      <div data-testid="syntax-highlighter">{code}</div>
    );

    const { rerender } = render(
      <MarkdownText components={{ SyntaxHighlighter }} />,
    );
    const first = mocks.components;
    rerender(<MarkdownText components={{ SyntaxHighlighter }} />);

    expect(mocks.components).toBe(first);
  });

  it("keeps the default html renderers in the composed map with overrides", () => {
    const SyntaxHighlighter = ({ code }: { code: string }) => (
      <div data-testid="syntax-highlighter">{code}</div>
    );

    render(<MarkdownText components={{ SyntaxHighlighter }} />);

    expect(mocks.components?.h1).toBeDefined();
    expect(mocks.components?.p).toBeDefined();
  });

  it("renders the default map with kit classes when no overrides are given", () => {
    mocks.messagePartText.text = "# Heading\n\nparagraph";
    try {
      render(<MarkdownText />);

      const heading = screen.getByText("Heading");
      expect(heading.closest(".aui-md-h1")).not.toBeNull();
      expect(screen.getByText("paragraph").closest(".aui-md-p")).not.toBeNull();
    } finally {
      mocks.messagePartText.text = "```tsx\nconst answer = 42;\n```";
    }
  });

  it("keeps code left to right on an RTL page and leaves prose alone", () => {
    mocks.messagePartText.text =
      "```tsx\nconst answer = 42;\n```\n\n```text\nمرحبا.\n```\n\n```\nأهلا.\n```";
    try {
      render(
        <div dir="rtl">
          <MarkdownText />
        </div>,
      );

      const directionOf = (text: string) =>
        screen.getByText(text).closest("[dir]")?.getAttribute("dir");
      expect(directionOf("const answer = 42;")).toBe("ltr");
      expect(directionOf("مرحبا.")).toBe("rtl");
      expect(directionOf("أهلا.")).toBe("rtl");
    } finally {
      mocks.messagePartText.text = "```tsx\nconst answer = 42;\n```";
    }
  });

  it("routes a fenced language through componentsByLanguage", () => {
    mocks.messagePartText.text =
      "```mermaid\ngraph TD; A-->B\n```\n\n```tsx\nconst answer = 42;\n```";
    try {
      const Mermaid = ({ code }: { code: string }) => (
        <div data-testid="mermaid">{code}</div>
      );

      render(
        <MarkdownText
          componentsByLanguage={{ mermaid: { SyntaxHighlighter: Mermaid } }}
        />,
      );

      expect(screen.getByTestId("mermaid").textContent).toBe(
        "graph TD; A-->B\n",
      );
      expect(screen.getAllByTestId("mermaid")).toHaveLength(1);
      expect(screen.getByText("const answer = 42;")).toBeTruthy();
    } finally {
      mocks.messagePartText.text = "```tsx\nconst answer = 42;\n```";
    }
  });

  it("waits for a click before loading an image from an unlisted origin", () => {
    mocks.messagePartText.text =
      "![chart](https://images.example/q?d=secret) ![logo](/logo.png)";
    try {
      const { container } = render(<MarkdownText />);

      const images = () =>
        [...container.querySelectorAll("img")].map((img) =>
          img.getAttribute("src"),
        );
      expect(images()).toEqual(["/logo.png"]);
      const load = screen.getByRole("button", {
        name: /chart.*Load from images\.example/,
      });

      fireEvent.click(load);

      expect(images()).toEqual([
        "https://images.example/q?d=secret",
        "/logo.png",
      ]);
      expect(
        container.querySelector("img")?.getAttribute("referrerpolicy"),
      ).toBe("no-referrer");
    } finally {
      mocks.messagePartText.text = "```tsx\nconst answer = 42;\n```";
    }
  });

  it("requires a new click when a streamed image URL changes", () => {
    mocks.messagePartText.text = "![chart](https://a.example/1.png)";
    try {
      const { container, rerender } = render(
        <MarkdownText imageOrigins={[]} />,
      );

      expect(container.querySelector("img")).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: /chart.*Load from a\.example/ }),
      );
      expect(container.querySelector("img")?.getAttribute("src")).toBe(
        "https://a.example/1.png",
      );

      mocks.messagePartText.text = "![chart](https://b.example/2.png)";
      rerender(<MarkdownText imageOrigins={[]} />);

      expect(container.querySelector("img")).toBeNull();
      expect(
        screen.getByRole("button", { name: /chart.*Load from b\.example/ }),
      ).toBeTruthy();
    } finally {
      mocks.messagePartText.text = "```tsx\nconst answer = 42;\n```";
    }
  });

  it("loads images from listed origins as the message renders", () => {
    mocks.messagePartText.text =
      "![a](https://cdn.example/a.png) ![b](https://other.example/b.png)";
    try {
      const { container } = render(
        <MarkdownText imageOrigins={["https://cdn.example"]} />,
      );

      expect(
        [...container.querySelectorAll("img")].map((img) =>
          img.getAttribute("src"),
        ),
      ).toEqual(["https://cdn.example/a.png"]);
      expect(
        screen.getByRole("button", { name: /Load from other\.example/ }),
      ).toBeTruthy();
    } finally {
      mocks.messagePartText.text = "```tsx\nconst answer = 42;\n```";
    }
  });

  it("gives a table its own horizontal scroll container", () => {
    mocks.messagePartText.text =
      "| ID |\n| --- |\n| aaaa0000bbbb1111cccc2222dddd3333 |";
    try {
      render(<MarkdownText />);

      const table = screen.getByRole("table");
      const wrapper = table.parentElement;

      expect(wrapper?.classList.contains("aui-md-table-wrapper")).toBe(true);
      expect(wrapper?.classList.contains("overflow-x-auto")).toBe(true);
      expect(table.classList.contains("aui-md-table")).toBe(true);
      expect(table.className).not.toContain("overflow");
    } finally {
      mocks.messagePartText.text = "```tsx\nconst answer = 42;\n```";
    }
  });
});
