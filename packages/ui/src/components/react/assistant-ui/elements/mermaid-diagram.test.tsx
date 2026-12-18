import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderMermaidSVG } from "beautiful-mermaid";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MermaidDiagram } from "./mermaid-diagram";

const mocks = vi.hoisted(() => ({ renderMermaidSVG: vi.fn() }));

vi.mock("beautiful-mermaid", async (importOriginal) => {
  const original = await importOriginal<typeof import("beautiful-mermaid")>();
  mocks.renderMermaidSVG.mockImplementation(original.renderMermaidSVG);
  return { ...original, renderMermaidSVG: mocks.renderMermaidSVG };
});

const FLOW = `graph TD
  W[Webview] -->|postMessage| H[Extension host]
  H --> W`;

const adoptedCss = () =>
  document.adoptedStyleSheets
    .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
    .join("\n");

const openZoom = () => {
  fireEvent.click(screen.getByRole("button", { name: "Expand diagram" }));
  return screen.getByRole("dialog", { name: "Diagram" });
};

describe("MermaidDiagram", () => {
  beforeEach(() => {
    Object.defineProperty(document, "adoptedStyleSheets", {
      value: [],
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(document, "adoptedStyleSheets");
  });

  it("renders without inline styles, which a strict CSP blocks", () => {
    const { container } = render(<MermaidDiagram code={FLOW} />);

    const diagram = container.querySelector('[data-slot="mermaid-diagram"]');
    const svg = diagram?.querySelector("svg");
    expect(svg).toBeTruthy();
    expect(diagram?.querySelector("style")).toBeNull();
    expect(svg?.hasAttribute("data-aui-style")).toBe(true);
    expect(svg?.style.getPropertyValue("--bg")).toBe("var(--background)");
    expect(svg?.style.getPropertyValue("--fg")).toBe("var(--foreground)");
    expect(adoptedCss()).toContain("--_node-fill");
    expect(adoptedCss()).not.toContain("@import");
  });

  it("removes a style element that only forms once another is removed", () => {
    vi.mocked(renderMermaidSVG).mockReturnValueOnce(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><sty<style>.a{color:red}</style>le>.b{color:blue}</style><g/></svg>',
    );
    const { container } = render(<MermaidDiagram code={FLOW} />);

    expect(container.querySelector("style")).toBeNull();
    expect(adoptedCss()).toContain(".a");
    expect(adoptedCss()).toContain(".b");
  });

  it("keeps duplicate selector styles in source order across extraction passes", () => {
    vi.mocked(renderMermaidSVG).mockReturnValueOnce(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><sty<style>.helper{color:black}</style>le>.a{color:red}</style><style>.a{color:blue}</style><g/></svg>',
    );
    render(<MermaidDiagram code={FLOW} />);

    const colors = document.adoptedStyleSheets.flatMap((sheet) =>
      [...sheet.cssRules]
        .filter(
          (rule): rule is CSSStyleRule =>
            rule instanceof CSSStyleRule && rule.selectorText.includes(".a"),
        )
        .map((rule) => rule.style.getPropertyValue("color")),
    );
    expect(colors).toEqual(["red", "blue"]);
  });

  it("keeps the label font rule that follows the font @import", () => {
    const { container } = render(<MermaidDiagram code={FLOW} />);

    const label = container.querySelector("svg text");
    const textRule = document.adoptedStyleSheets
      .flatMap((sheet) => [...sheet.cssRules])
      .find(
        (rule): rule is CSSStyleRule =>
          rule instanceof CSSStyleRule &&
          label !== null &&
          label.matches(rule.selectorText) &&
          rule.style.getPropertyValue("font-family") !== "",
      );
    expect(textRule?.style.getPropertyValue("font-family")).toMatch(
      /^["']?Inter["']?,\s*system-ui,\s*sans-serif$/,
    );
  });

  it("scopes the adopted rules to the diagram, leaving other SVGs alone", () => {
    const { container } = render(
      <>
        <MermaidDiagram code={FLOW} />
        <svg aria-hidden data-testid="other">
          <text>other</text>
        </svg>
      </>,
    );

    const inside = container.querySelector('[data-slot="mermaid-diagram"]');
    const other = screen.getByTestId("other");
    const rules = document.adoptedStyleSheets.flatMap((sheet) =>
      [...sheet.cssRules].filter(
        (rule): rule is CSSStyleRule => rule instanceof CSSStyleRule,
      ),
    );
    expect(rules.length).toBeGreaterThan(0);
    expect(
      rules.some((rule) =>
        inside?.querySelector("svg")?.matches(rule.selectorText),
      ),
    ).toBe(true);
    for (const rule of rules) {
      expect(other.matches(rule.selectorText)).toBe(false);
      expect(other.querySelector("text")?.matches(rule.selectorText)).toBe(
        false,
      );
    }
  });

  it("renders the original markup without constructable stylesheets", () => {
    Reflect.deleteProperty(document, "adoptedStyleSheets");
    const replaceSync = Object.getOwnPropertyDescriptor(
      CSSStyleSheet.prototype,
      "replaceSync",
    );
    Reflect.deleteProperty(CSSStyleSheet.prototype, "replaceSync");
    try {
      const { container } = render(<MermaidDiagram code={FLOW} />);

      const diagram = container.querySelector('[data-slot="mermaid-diagram"]');
      const svg = diagram?.querySelector("svg");
      expect(diagram?.querySelector("style")?.textContent).toContain(
        "--_node-fill",
      );
      expect(svg?.getAttribute("style")).toContain("--bg:var(--background)");
      expect(svg?.hasAttribute("data-aui-style")).toBe(false);
    } finally {
      if (replaceSync) {
        Object.defineProperty(
          CSSStyleSheet.prototype,
          "replaceSync",
          replaceSync,
        );
      }
    }
  });

  it("shares one stylesheet between diagrams and removes it with the last", () => {
    const first = render(<MermaidDiagram code={FLOW} />);
    const second = render(<MermaidDiagram code={FLOW} />);
    expect(document.adoptedStyleSheets).toHaveLength(1);

    first.unmount();
    expect(document.adoptedStyleSheets).toHaveLength(1);
    second.unmount();
    expect(document.adoptedStyleSheets).toHaveLength(0);
  });

  it.each([
    ["a dangling edge", "graph TD\n  A --> "],
    ["a dangling labeled edge", "flowchart LR\n  A -->|label|"],
    ["a dangling dotted edge", "graph TD\n  A -.-> "],
    ["a dangling edge after a complete one", "graph TD\n  A --> B ==> "],
    ["an empty diagram", "graph TD"],
  ])("shows the fallback for %s", (_, code) => {
    const { container } = render(<MermaidDiagram code={code} />);

    expect(screen.getByText("diagram could not be rendered")).toBeTruthy();
    expect(container.querySelector("svg")).toBeNull();
  });

  it("renders a complete diagram whose labels contain arrows", () => {
    const { container } = render(
      <MermaidDiagram code={"graph LR\n  A[a --> b] --> B"} />,
    );

    expect(screen.queryByText("diagram could not be rendered")).toBeNull();
    expect(container.querySelector("svg")).toBeTruthy();
  });

  it("gives the zoom overlay its own ids and points its references at them", () => {
    const { container } = render(
      <StrictMode>
        <MermaidDiagram code={FLOW} />
      </StrictMode>,
    );
    const overlay = openZoom();

    const ids = (root: Element) =>
      [...root.querySelectorAll("[id]")].map((el) => el.id);
    const markerEnds = (root: Element) =>
      [...root.querySelectorAll("[marker-end]")].map((el) =>
        el.getAttribute("marker-end"),
      );
    expect(ids(container)).toEqual(["arrowhead", "arrowhead-start"]);
    expect(ids(overlay)).toEqual(["arrowhead-zoom", "arrowhead-start-zoom"]);
    expect(markerEnds(container)).toEqual([
      "url(#arrowhead)",
      "url(#arrowhead)",
    ]);
    expect(markerEnds(overlay)).toEqual([
      "url(#arrowhead-zoom)",
      "url(#arrowhead-zoom)",
    ]);
  });

  it.each([
    [
      "a sequence message",
      "sequenceDiagram\n  User->>kid=: verify onmouseover=alert(1) token",
      ".message",
    ],
    [
      "a class relationship",
      'classDiagram\n  A "x onmouseover=alert(1) y" --> "1" B : id=',
      ".class-relationship",
    ],
  ])(
    "keeps the label of %s out of the zoom overlay's attribute names",
    (_, code, selector) => {
      const { container } = render(<MermaidDiagram code={code} />);
      const overlay = openZoom();

      const attributeNames = (root: Element) =>
        [...(root.querySelector(selector)?.attributes ?? [])].map(
          (attr) => attr.name,
        );
      expect(attributeNames(container)).toContain("data-label");
      expect(attributeNames(overlay)).toEqual(attributeNames(container));
    },
  );

  it("checks a long run of link characters in linear time", () => {
    const code = `graph TD\n  A --> B\n  A ${"-".repeat(60_000)} B`;

    const start = performance.now();
    const { container } = render(<MermaidDiagram code={code} />);

    expect(performance.now() - start).toBeLessThan(2000);
    expect(screen.queryByText("diagram could not be rendered")).toBeNull();
    expect(container.querySelector("svg")).toBeTruthy();
  });
});
