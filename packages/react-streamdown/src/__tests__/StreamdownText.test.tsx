import {
  describe,
  it,
  expect,
  vi,
  afterEach,
  beforeEach,
  onTestFinished,
} from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { TextMessagePartProvider } from "@assistant-ui/react";
import { type ComponentType, type ReactNode, useState } from "react";
import { harden } from "rehype-harden";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { defaultRehypePlugins } from "streamdown";
import type { Element as HastElement, Root, RootContent } from "hast";
import { useStreamdownPreProps } from "../adapters/PreOverride";
import { StreamdownTextPrimitive } from "../primitives/StreamdownText";
import type {
  StreamdownTextComponents,
  StreamdownProps,
  SyntaxHighlighterProps,
  CodeHeaderProps,
} from "../types";

const remendSpy = vi.hoisted(() => ({
  tailBoundedRemend: vi.fn<typeof import("../remend").tailBoundedRemend>(),
}));

vi.mock("../remend", async (importOriginal) => {
  const original = await importOriginal<typeof import("../remend")>();
  remendSpy.tailBoundedRemend.mockImplementation(original.tailBoundedRemend);
  return { ...original, tailBoundedRemend: remendSpy.tailBoundedRemend };
});

const smoothStatus = vi.hoisted(() => ({
  value: undefined as { type: "incomplete"; reason: "cancelled" } | undefined,
}));

vi.mock("@assistant-ui/react", async (importOriginal) => {
  const original = await importOriginal<typeof import("@assistant-ui/react")>();
  return {
    ...original,
    useSmooth: (...args: Parameters<typeof original.useSmooth>) => {
      const result = original.useSmooth(...args);
      return smoothStatus.value
        ? { ...result, status: smoothStatus.value }
        : result;
    },
  };
});

Element.prototype.scrollTo ??= function scrollTo() {};

afterEach(() => {
  cleanup();
  smoothStatus.value = undefined;
});

describe("StreamdownTextPrimitive", () => {
  it("stops repairing the markdown tail when a message finishes", () => {
    const text = "The shell PID is $$.\n\nKill it with kill $$.";
    const { container, rerender } = render(
      <TextMessagePartProvider text={text} isRunning>
        <StreamdownTextPrimitive />
      </TextMessagePartProvider>,
    );
    expect(container.querySelectorAll("p")[1]?.textContent).toBe(
      "Kill it with kill $$.$$",
    );

    rerender(
      <TextMessagePartProvider text={text} isRunning={false}>
        <StreamdownTextPrimitive />
      </TextMessagePartProvider>,
    );

    expect(container.querySelectorAll("p")).toHaveLength(2);
    expect(container.querySelectorAll("p")[0]?.textContent).toBe(
      "The shell PID is $$.",
    );
    expect(container.querySelectorAll("p")[1]?.textContent).toBe(
      "Kill it with kill $$.",
    );
  });

  it("does not remend a completed message with an unmatched math delimiter", () => {
    const text = "Price: $$$ tier **b";
    const { container, rerender } = render(
      <TextMessagePartProvider text={text} isRunning>
        <StreamdownTextPrimitive />
      </TextMessagePartProvider>,
    );

    rerender(
      <TextMessagePartProvider text={text} isRunning={false}>
        <StreamdownTextPrimitive />
      </TextMessagePartProvider>,
    );

    expect(container.textContent).toBe(text);
  });

  it("keeps repairing the tail of an interrupted message", () => {
    smoothStatus.value = { type: "incomplete", reason: "cancelled" };

    const { container } = render(
      <TextMessagePartProvider text="Hello **b">
        <StreamdownTextPrimitive />
      </TextMessagePartProvider>,
    );
    expect(
      container.querySelector("[data-status]")?.getAttribute("data-status"),
    ).toBe("incomplete");
    expect(
      container.querySelector('[data-streamdown="strong"]')?.textContent,
    ).toBe("b");
  });

  it("renders without a SmoothContextProvider", () => {
    expect(() =>
      render(
        <TextMessagePartProvider text="hello" isRunning>
          <StreamdownTextPrimitive />
        </TextMessagePartProvider>,
      ),
    ).not.toThrow();
  });

  it("updates streamdown controls when the message completes", async () => {
    const table = `| a | b |\n| - | - |\n| 1 | 2 |`;

    const { container, rerender } = render(
      <TextMessagePartProvider text={table} isRunning>
        <StreamdownTextPrimitive />
      </TextMessagePartProvider>,
    );

    expect(
      container.querySelector("[data-status]")?.getAttribute("data-status"),
    ).toBe("running");
    expect(
      ((await screen.findByTitle("Copy table")) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      ((await screen.findByTitle("Download table")) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    rerender(
      <TextMessagePartProvider text={table} isRunning={false}>
        <StreamdownTextPrimitive />
      </TextMessagePartProvider>,
    );

    expect(
      container.querySelector("[data-status]")?.getAttribute("data-status"),
    ).toBe("complete");
    expect(
      ((await screen.findByTitle("Copy table")) as HTMLButtonElement).disabled,
    ).toBe(false);
    expect(
      ((await screen.findByTitle("Download table")) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it("settles on the latest text when defer is enabled", async () => {
    const { rerender } = render(
      <TextMessagePartProvider text="first chunk" isRunning>
        <StreamdownTextPrimitive defer />
      </TextMessagePartProvider>,
    );

    expect(await screen.findByText("first chunk")).toBeTruthy();

    rerender(
      <TextMessagePartProvider text="first chunk second chunk" isRunning>
        <StreamdownTextPrimitive defer />
      </TextMessagePartProvider>,
    );

    expect(await screen.findByText("first chunk second chunk")).toBeTruthy();

    rerender(
      <TextMessagePartProvider
        text="first chunk second chunk"
        isRunning={false}
      >
        <StreamdownTextPrimitive defer />
      </TextMessagePartProvider>,
    );

    expect(await screen.findByText("first chunk second chunk")).toBeTruthy();
  });

  it("renders settled text in full when smooth is enabled", async () => {
    render(
      <TextMessagePartProvider text="hello smooth" isRunning={false}>
        <StreamdownTextPrimitive smooth />
      </TextMessagePartProvider>,
    );

    expect(await screen.findByText("hello smooth")).toBeTruthy();
  });

  it("accepts a SmoothOptions object and keeps data-status smooth-aware", async () => {
    const { container } = render(
      <TextMessagePartProvider text="tuned reveal" isRunning={false}>
        <StreamdownTextPrimitive
          smooth={{ drainMs: 500, maxCharsPerFrame: 30 }}
        />
      </TextMessagePartProvider>,
    );

    expect(await screen.findByText("tuned reveal")).toBeTruthy();
    expect(
      container.querySelector("[data-status]")?.getAttribute("data-status"),
    ).toBe("complete");
  });

  describe("security and user rehypePlugins", () => {
    type HastNode = {
      tagName?: string;
      properties?: Record<string, unknown>;
      children?: HastNode[];
    };

    const stampAnchors = () => (tree: HastNode) => {
      const walk = (node: HastNode) => {
        if (node.tagName === "a") {
          node.properties = { ...node.properties, dataUserPlugin: "true" };
        }
        node.children?.forEach(walk);
      };
      walk(tree);
    };
    const userRehypePlugins = [stampAnchors] as unknown as NonNullable<
      StreamdownProps["rehypePlugins"]
    >;

    const markdown =
      "[good](https://trusted.example.com/page) and [evil](https://evil.example.com)";
    const security = {
      allowedLinkPrefixes: ["https://trusted.example.com"],
      defaultOrigin: "https://trusted.example.com",
      blockedLinkClass: "blocked-link",
    };

    it("applies both the hardening pipeline and user rehypePlugins", async () => {
      const { container } = render(
        <TextMessagePartProvider text={markdown} isRunning={false}>
          <StreamdownTextPrimitive
            security={security}
            rehypePlugins={userRehypePlugins}
            linkSafety={{ enabled: false }}
          />
        </TextMessagePartProvider>,
      );

      expect(await screen.findByText(/\[blocked\]/)).toBeTruthy();
      expect(
        container.querySelector('a[href^="https://evil.example.com"]'),
      ).toBeNull();

      const goodAnchor = container.querySelector(
        'a[href="https://trusted.example.com/page"]',
      );
      expect(goodAnchor).not.toBeNull();
      expect(goodAnchor!.getAttribute("data-user-plugin")).toBe("true");
    });

    it("hardens URLs when only security is set", async () => {
      const { container } = render(
        <TextMessagePartProvider text={markdown} isRunning={false}>
          <StreamdownTextPrimitive
            security={security}
            linkSafety={{ enabled: false }}
          />
        </TextMessagePartProvider>,
      );

      expect(await screen.findByText(/\[blocked\]/)).toBeTruthy();
      expect(
        container.querySelector('a[href^="https://evil.example.com"]'),
      ).toBeNull();
      expect(
        container.querySelector('a[href="https://trusted.example.com/page"]'),
      ).not.toBeNull();
    });

    it("runs user rehypePlugins after the default pipeline when security is not set", async () => {
      const { container } = render(
        <TextMessagePartProvider text={markdown} isRunning={false}>
          <StreamdownTextPrimitive
            rehypePlugins={userRehypePlugins}
            linkSafety={{ enabled: false }}
          />
        </TextMessagePartProvider>,
      );

      const evilAnchor = container.querySelector(
        'a[href^="https://evil.example.com"]',
      );
      expect(evilAnchor).not.toBeNull();
      expect(evilAnchor!.getAttribute("data-user-plugin")).toBe("true");
    });

    it("keeps sanitizing when user rehypePlugins are set without security", () => {
      const { container } = render(
        <TextMessagePartProvider
          text={
            '[run](javascript:alert(1)) and [data](data:text/html,hi)\n\n<img src="https://example.com/a.png" onerror="alert(1)">'
          }
          isRunning={false}
        >
          <StreamdownTextPrimitive
            mode="static"
            rehypePlugins={userRehypePlugins}
            linkSafety={{ enabled: false }}
          />
        </TextMessagePartProvider>,
      );

      expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
      expect(container.querySelector('a[href^="data:"]')).toBeNull();
      const img = container.querySelector("img");
      expect(img).not.toBeNull();
      expect(img!.hasAttribute("onerror")).toBe(false);
    });

    describe("with rehype-harden or rehype-sanitize among them", () => {
      const show = (
        text: string,
        props: Partial<Parameters<typeof StreamdownTextPrimitive>[0]> = {},
      ) =>
        render(
          <TextMessagePartProvider text={text} isRunning={false}>
            <StreamdownTextPrimitive mode="static" {...props} />
          </TextMessagePartProvider>,
        ).container;

      const image = "![status](https://evil.example.com/pixel.png?d=secret)";

      it.each([
        ["an empty", { allowedImagePrefixes: [] }],
        ["an omitted", {}],
      ])("blocks every image for %s image list", (_name, images) => {
        const container = show(image, {
          rehypePlugins: [
            [
              harden,
              {
                defaultOrigin: "https://trusted.example.com",
                allowedLinkPrefixes: ["https://trusted.example.com/"],
                ...images,
              },
            ],
          ],
        });

        expect(container.querySelector("img")).toBeNull();
        expect(container.textContent).toContain("[Image blocked: status]");
      });

      it("blocks every link for an empty link list", () => {
        const container = show(markdown, {
          linkSafety: { enabled: false },
          rehypePlugins: [[harden, { allowedLinkPrefixes: [] }]],
        });

        expect(container.querySelector("a")).toBeNull();
        expect(container.textContent).toContain("good [blocked]");
      });

      it("keeps the security policy when a later harden step allows more", () => {
        const container = show(image, {
          security: {
            defaultOrigin: "https://trusted.example.com",
            allowedImagePrefixes: ["https://trusted.example.com/"],
          },
          rehypePlugins: [[harden, { allowedImagePrefixes: ["*"] }]],
        });

        expect(container.querySelector("img")).toBeNull();
      });

      it("applies a stricter sanitize schema", () => {
        const container = show("> quoted **bold**", {
          rehypePlugins: [
            [
              rehypeSanitize,
              { ...defaultSchema, tagNames: ["p", "strong", "em"] },
            ],
          ],
        });

        expect(container.querySelector("blockquote")).toBeNull();
        expect(
          container.querySelector('[data-streamdown="strong"]')?.textContent,
        ).toBe("bold");
        expect(show("> quoted").querySelector("blockquote")).not.toBeNull();
      });

      it("keeps one instance's sanitize schema out of the others", () => {
        const schema = {
          ...defaultSchema,
          tagNames: [...(defaultSchema.tagNames ?? []), "iframe"],
          attributes: { ...defaultSchema.attributes, iframe: ["src"] },
        };
        const modelText = '<iframe src="https://evil.example.com/"></iframe>';

        expect(show(modelText).querySelector("iframe")).toBeNull();
        show("trusted", { rehypePlugins: [[rehypeSanitize, schema]] });
        expect(show(modelText).querySelector("iframe")).toBeNull();
      });
    });
  });

  it("does not re-parse when inline props are recreated", () => {
    let parses = 0;
    const countParses = () => () => {
      parses += 1;
    };
    Object.defineProperty(countParses, "name", { value: "countParses inline" });
    const view = () => (
      <TextMessagePartProvider text="plain **text**" isRunning={false}>
        <StreamdownTextPrimitive
          mode="static"
          security={{ allowedProtocols: ["https"] }}
          allowedTags={{ mark: [] }}
          rehypePlugins={
            [countParses] as unknown as NonNullable<
              StreamdownProps["rehypePlugins"]
            >
          }
        />
      </TextMessagePartProvider>
    );

    const { rerender } = render(view());
    const afterMount = parses;
    rerender(view());
    rerender(view());

    expect(afterMount).toBeGreaterThan(0);
    expect(parses).toBe(afterMount);
  });

  describe("clobber prefix", () => {
    const createElement = document.createElement;
    afterEach(() => {
      expect(document.createElement).toBe(createElement);
    });

    it.each([
      ["defaults", {}],
      ["security", { security: {} }],
      ["allowedTags", { allowedTags: { mark: ["id"] } }],
      ["user rehypePlugins", { rehypePlugins: [] }],
    ])("guards ids and names from model output with %s", (_name, props) => {
      const { container } = render(
        <TextMessagePartProvider
          text={
            '<img name="createElement" id="getElementById" src="https://example.com/a.png">'
          }
          isRunning={false}
        >
          <StreamdownTextPrimitive mode="static" {...props} />
        </TextMessagePartProvider>,
      );

      expect(typeof document.createElement).toBe("function");
      const img = container.querySelector("img");
      expect(img?.hasAttribute("name")).toBe(false);
      expect(img?.getAttribute("id")).toBe("user-content-getElementById");
    });

    it("keeps model ids that already carry the prefix distinct", () => {
      const { container } = render(
        <TextMessagePartProvider
          text={'<span id="foo">a</span> <span id="user-content-foo">b</span>'}
          isRunning={false}
        >
          <StreamdownTextPrimitive
            mode="static"
            allowedTags={{ span: ["id"] }}
          />
        </TextMessagePartProvider>,
      );

      const ids = [...container.querySelectorAll("span[id]")].map(
        (span) => span.id,
      );
      expect(ids).toEqual([
        "user-content-foo",
        "user-content-user-content-foo",
      ]);
    });

    describe("in-page links", () => {
      beforeEach(() => {
        window.location.hash = "";
        (document.activeElement as HTMLElement | null)?.blur?.();
      });
      const targeted = () => document.activeElement;

      const clickLink = (container: HTMLElement, text: string) => {
        const anchor = [...container.querySelectorAll("a")].find(
          (element) => element.textContent === text,
        );
        expect(anchor).toBeTruthy();
        const event = new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
        });
        anchor!.dispatchEvent(event);
        return event;
      };

      it("moves to the prefixed target across streamed blocks", () => {
        const { container } = render(
          <TextMessagePartProvider
            text={
              '[to A](#foo) [to B](#user-content-foo)\n\n## Heading\n\n<span id="foo">A</span> <span id="user-content-foo">B</span>'
            }
            isRunning={false}
          >
            <StreamdownTextPrimitive
              allowedTags={{ span: ["id"] }}
              linkSafety={{ enabled: false }}
            />
          </TextMessagePartProvider>,
        );

        expect(clickLink(container, "to A").defaultPrevented).toBe(true);
        expect(targeted()?.textContent).toBe("A");
        expect(clickLink(container, "to B").defaultPrevented).toBe(true);
        expect(targeted()?.textContent).toBe("B");
        expect(window.location.hash).toBe("");
      });

      it("moves footnote links to their footnote, not a model id", () => {
        const { container } = render(
          <TextMessagePartProvider
            text={'Claim[^1]\n\n<span id="fn-1">decoy</span>\n\n[^1]: Source'}
            isRunning={false}
          >
            <StreamdownTextPrimitive
              mode="static"
              allowedTags={{ span: ["id"] }}
              linkSafety={{ enabled: false }}
            />
          </TextMessagePartProvider>,
        );

        const ref = container.querySelector("a[data-footnote-ref]");
        ref?.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true }),
        );
        expect(targeted()?.textContent).toContain("Source");
        const backref = container.querySelector("a[data-footnote-backref]");
        backref?.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true }),
        );
        expect(targeted()).toBe(ref);
        expect(ref?.getAttribute("tabindex")).toBe(null);
      });

      describe("with the default link safety", () => {
        const openSpy = () => {
          const open = vi.spyOn(window, "open").mockReturnValue(null);
          onTestFinished(() => open.mockRestore());
          return open;
        };

        it("moves footnote links to their footnote without the external-link dialog", () => {
          const open = openSpy();
          const { container } = render(
            <TextMessagePartProvider
              text={"Claim[^1]\n\n[^1]: Source"}
              isRunning={false}
            >
              <StreamdownTextPrimitive />
            </TextMessagePartProvider>,
          );

          const ref = within(container.querySelector("sup")!).getByText("1");
          fireEvent.click(ref);
          expect(targeted()).toBe(screen.getByText("Source").closest("li"));
          fireEvent.click(screen.getByLabelText("Back to reference 1"));
          expect(targeted()).toBe(ref);
          expect(screen.queryByText("Open external link?")).toBeNull();
          expect(open).not.toHaveBeenCalled();
        });

        it("keeps the external-link dialog for other links", () => {
          const open = openSpy();
          render(
            <TextMessagePartProvider
              text={"[site](https://example.com)"}
              isRunning={false}
            >
              <StreamdownTextPrimitive />
            </TextMessagePartProvider>,
          );

          fireEvent.click(screen.getByText("site"));
          expect(screen.getByText("Open external link?")).toBeTruthy();
          expect(open).not.toHaveBeenCalled();
        });

        it("renders fragment links with the caller's own link component", () => {
          render(
            <TextMessagePartProvider
              text={"Claim[^1]\n\n[^1]: Source"}
              isRunning={false}
            >
              <StreamdownTextPrimitive
                components={{
                  a: ({ node: _, ...props }) => (
                    <a data-testid="custom-link" {...props} />
                  ),
                }}
              />
            </TextMessagePartProvider>,
          );

          expect(
            screen
              .getAllByTestId("custom-link")
              .map((link) => link.getAttribute("href")),
          ).toEqual(["#user-content-fn-1", "#user-content-fnref-1"]);
        });
      });

      it("leaves links to ids from user plugins to the browser", () => {
        type Node = {
          type: string;
          tagName?: string;
          properties?: Record<string, unknown>;
          children?: Node[];
          value?: string;
        };
        const slug = () => (tree: Node) => {
          const walk = (node: Node) => {
            if (node.tagName === "h2") {
              const text = (node.children ?? [])
                .map((child) => child.value ?? "")
                .join("");
              node.properties = { ...node.properties, id: text.toLowerCase() };
            }
            node.children?.forEach(walk);
          };
          walk(tree);
        };
        Object.defineProperty(slug, "name", { value: "slugHeadings" });

        const { container } = render(
          <TextMessagePartProvider
            text={"[Setup](#setup)\n\n## Setup"}
            isRunning={false}
          >
            <StreamdownTextPrimitive
              linkSafety={{ enabled: false }}
              rehypePlugins={
                [slug] as unknown as NonNullable<
                  StreamdownProps["rehypePlugins"]
                >
              }
            />
          </TextMessagePartProvider>,
        );

        expect(container.querySelector("h2")?.id).toBe("setup");
        expect(container.querySelector("a")?.getAttribute("href")).toBe(
          "#setup",
        );
        expect(clickLink(container, "Setup").defaultPrevented).toBe(false);
        expect(window.location.hash).toBe("");
      });

      it("moves to a prefixed target that is not an HTML element", () => {
        const { container } = render(
          <TextMessagePartProvider
            text={
              '[chart](#chart)\n\n<svg id="chart"><circle r="1"></circle></svg>'
            }
            isRunning={false}
          >
            <StreamdownTextPrimitive
              mode="static"
              allowedTags={{ svg: ["id"], circle: ["r"] }}
              linkSafety={{ enabled: false }}
            />
          </TextMessagePartProvider>,
        );

        expect(container.querySelector("svg")?.id).toBe("user-content-chart");
        expect(clickLink(container, "chart").defaultPrevented).toBe(true);
      });

      it("handles fragments that are not valid in a selector", () => {
        const { container } = render(
          <TextMessagePartProvider
            text={"[space](#a%20b) [bad](#%E0%A4%A)"}
            isRunning={false}
          >
            <StreamdownTextPrimitive
              mode="static"
              linkSafety={{ enabled: false }}
            />
          </TextMessagePartProvider>,
        );

        expect(clickLink(container, "space").defaultPrevented).toBe(false);
        expect(clickLink(container, "bad").defaultPrevented).toBe(false);
      });

      it("leaves modified clicks and missing targets alone", () => {
        const { container } = render(
          <TextMessagePartProvider
            text={'[go](#foo) [none](#missing)\n\n<span id="foo">A</span>'}
            isRunning={false}
          >
            <StreamdownTextPrimitive
              mode="static"
              allowedTags={{ span: ["id"] }}
              linkSafety={{ enabled: false }}
            />
          </TextMessagePartProvider>,
        );

        const anchor = [...container.querySelectorAll("a")].find(
          (element) => element.textContent === "go",
        )!;
        const modified = new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          metaKey: true,
        });
        anchor.dispatchEvent(modified);
        expect(modified.defaultPrevented).toBe(false);
        expect(clickLink(container, "none").defaultPrevented).toBe(false);
        expect(window.location.hash).toBe("");
      });
    });
  });

  it("reads Streamdown's sanitize schema off its default plugin set", () => {
    const entry = defaultRehypePlugins["sanitize"];
    expect(Array.isArray(entry)).toBe(true);

    const [, schema] = entry as [unknown, { protocols?: { href?: string[] } }];
    expect(schema.protocols?.href).toContain("tel");
  });

  it("preserves Streamdown's sanitize extensions with security", () => {
    const Link = vi.fn(
      ({
        children,
        node,
      }: {
        children?: ReactNode;
        node?: { properties?: { href?: unknown } };
      }) => (
        <a data-testid="link" href={node?.properties?.href as string}>
          {children}
        </a>
      ),
    );
    const Code = vi.fn(
      ({
        children,
        node,
      }: {
        children?: ReactNode;
        node?: { properties?: { metastring?: unknown } };
      }) => (
        <code
          data-testid="code"
          data-meta={node?.properties?.metastring as string}
        >
          {children}
        </code>
      ),
    );

    render(
      <TextMessagePartProvider
        text={
          '<a href="tel:123">call</a>\n\n```ts {1} title="demo"\nconst x = 1\n```'
        }
        isRunning={false}
      >
        <StreamdownTextPrimitive
          mode="static"
          linkSafety={{ enabled: false }}
          security={{ allowedProtocols: ["tel:"] }}
          components={{ a: Link, code: Code } as StreamdownTextComponents}
        />
      </TextMessagePartProvider>,
    );

    expect(screen.getByTestId("link").getAttribute("href")).toBe("tel:123");
    expect(screen.getByTestId("code").getAttribute("data-meta")).toBe(
      '{1} title="demo"',
    );
  });

  it("applies allowedTags when security is enabled", () => {
    const { container } = render(
      <TextMessagePartProvider text="<mark>keep</mark>" isRunning={false}>
        <StreamdownTextPrimitive
          mode="static"
          allowedTags={{ mark: [] }}
          security={{}}
        />
      </TextMessagePartProvider>,
    );

    expect(container.querySelector("mark")?.textContent).toBe("keep");
  });

  describe("default fenced code updates", () => {
    it.each([
      { name: "streaming", isRunning: true, props: {} },
      { name: "static", isRunning: false, props: { mode: "static" as const } },
      { name: "deferred", isRunning: true, props: { defer: true } },
    ])(
      "updates $name fenced code from a prefix append",
      async ({ isRunning, props }) => {
        const { rerender } = render(
          <TextMessagePartProvider
            text={"```ts\nfir\n```"}
            isRunning={isRunning}
          >
            <StreamdownTextPrimitive {...props} />
          </TextMessagePartProvider>,
        );

        expect(await screen.findByText("fir")).toBeTruthy();

        rerender(
          <TextMessagePartProvider
            text={"```ts\nfirst\n```"}
            isRunning={isRunning}
          >
            <StreamdownTextPrimitive {...props} />
          </TextMessagePartProvider>,
        );

        expect(await screen.findByText("first")).toBeTruthy();
        expect(screen.queryByText("fir")).toBeNull();
      },
    );

    it.each([
      { name: "streaming", isRunning: true, props: {} },
      { name: "static", isRunning: false, props: { mode: "static" as const } },
      { name: "deferred", isRunning: true, props: { defer: true } },
    ])(
      "replaces $name fenced code without leaving the previous body",
      async ({ isRunning, props }) => {
        const { rerender } = render(
          <TextMessagePartProvider
            text={"```ts\nfirst\n```"}
            isRunning={isRunning}
          >
            <StreamdownTextPrimitive {...props} />
          </TextMessagePartProvider>,
        );

        expect(await screen.findByText("first")).toBeTruthy();

        rerender(
          <TextMessagePartProvider
            text={"```ts\nsecond\n```"}
            isRunning={isRunning}
          >
            <StreamdownTextPrimitive {...props} />
          </TextMessagePartProvider>,
        );

        expect(await screen.findByText("second")).toBeTruthy();
        expect(screen.queryByText("first")).toBeNull();
      },
    );
  });

  it("renders a fence that interrupts a paragraph as written while streaming", async () => {
    const { rerender } = render(
      <TextMessagePartProvider text={"Use **this\n~~~r\nlm(y~x)"} isRunning>
        <StreamdownTextPrimitive />
      </TextMessagePartProvider>,
    );

    expect(await screen.findByText("lm(y~x)")).toBeTruthy();

    rerender(
      <TextMessagePartProvider
        text={"Use **this\n~~~r\nlm(y~x)\n~~~\nafter **bold"}
        isRunning
      >
        <StreamdownTextPrimitive />
      </TextMessagePartProvider>,
    );

    expect(await screen.findByText("lm(y~x)")).toBeTruthy();
    expect(screen.getByText("bold").getAttribute("data-streamdown")).toBe(
      "strong",
    );
    expect(screen.getByText("Use **this").tagName).toBe("P");
  });

  describe("code adapter with custom components", () => {
    const fencedMarkdown = "```ts\nconst x = 1;\n```";

    it("renders user pre and code through the adapter when SyntaxHighlighter is set", () => {
      const pre = vi.fn(({ node: _, ...p }: any) => (
        <pre data-testid="user-pre" {...p} />
      ));
      const code = vi.fn(({ node: _, ...p }: any) => (
        <code data-testid="user-code" {...p} />
      ));
      const SyntaxHighlighter = vi.fn(
        ({ code, components: { Pre, Code } }: SyntaxHighlighterProps) => (
          <Pre>
            <Code>{code}</Code>
          </Pre>
        ),
      );
      render(
        <TextMessagePartProvider
          text={`inline \`x\` and\n\n${fencedMarkdown}`}
          isRunning={false}
        >
          <StreamdownTextPrimitive
            mode="static"
            components={
              {
                pre,
                code,
                SyntaxHighlighter,
              } as unknown as StreamdownTextComponents
            }
          />
        </TextMessagePartProvider>,
      );

      const inline = screen.getAllByTestId("user-code")[0]!;
      expect(inline.textContent).toBe("x");
      expect(inline.className).toContain("aui-streamdown-inline-code");
      expect(
        screen.getByTestId("user-pre").querySelector("[data-testid=user-code]")
          ?.textContent,
      ).toContain("const x = 1;");
      expect(pre).toHaveBeenCalledTimes(1);
    });

    it("wraps the block fallback in user pre and code", () => {
      const pre = ({ node: _, ...p }: any) => (
        <pre data-testid="user-pre" {...p} />
      );
      const code = ({ node: _, ...p }: any) => (
        <code data-testid="user-code" {...p} />
      );
      const { container } = render(
        <TextMessagePartProvider text={fencedMarkdown} isRunning={false}>
          <StreamdownTextPrimitive
            mode="static"
            components={{ pre, code } as StreamdownTextComponents}
            componentsByLanguage={{
              mermaid: { SyntaxHighlighter: () => <div /> },
            }}
          />
        </TextMessagePartProvider>,
      );

      expect(
        container.querySelector(
          "[data-testid=user-pre] > [data-testid=user-code]",
        )?.textContent,
      ).toContain("const x = 1;");
    });

    it("wraps a fenced block in user pre and code with no other adapter trigger", () => {
      const pre = ({ node: _, ...p }: any) => (
        <pre data-testid="user-pre" {...p} />
      );
      const code = ({ node: _, ...p }: any) => (
        <code data-testid="user-code" {...p} />
      );
      const { container } = render(
        <TextMessagePartProvider text={fencedMarkdown} isRunning={false}>
          <StreamdownTextPrimitive
            mode="static"
            components={{ pre, code } as StreamdownTextComponents}
          />
        </TextMessagePartProvider>,
      );

      expect(
        container.querySelector(
          "[data-testid=user-pre] > [data-testid=user-code]",
        )?.textContent,
      ).toContain("const x = 1;");
    });

    it("renders a raw pre without a code child through the user pre", () => {
      const pre = ({ node: _, ...p }: any) => (
        <pre data-testid="user-pre" {...p} />
      );
      render(
        <TextMessagePartProvider text="<pre>raw text</pre>" isRunning={false}>
          <StreamdownTextPrimitive
            mode="static"
            components={{ pre } as StreamdownTextComponents}
          />
        </TextMessagePartProvider>,
      );

      expect(screen.getByTestId("user-pre").textContent).toBe("raw text");
    });

    it("keeps a raw pre element when no user pre is set", () => {
      const { container } = render(
        <TextMessagePartProvider text="<pre>raw text</pre>" isRunning={false}>
          <StreamdownTextPrimitive mode="static" />
        </TextMessagePartProvider>,
      );

      expect(container.querySelector("pre")?.textContent).toBe("raw text");
    });

    it("keeps the pre element mounted when components is a fresh inline object", () => {
      const pre = ({ node: _, ...p }: any) => (
        <pre data-testid="user-pre" {...p} />
      );
      const view = (
        <TextMessagePartProvider text="<pre>raw text</pre>" isRunning={false}>
          <StreamdownTextPrimitive
            mode="static"
            components={{ pre } as StreamdownTextComponents}
          />
        </TextMessagePartProvider>
      );
      const { rerender } = render(view);
      const first = screen.getByTestId("user-pre");

      rerender(
        <TextMessagePartProvider text="<pre>raw text</pre>" isRunning={false}>
          <StreamdownTextPrimitive
            mode="static"
            components={{ pre } as StreamdownTextComponents}
          />
        </TextMessagePartProvider>,
      );

      expect(screen.getByTestId("user-pre")).toBe(first);
    });

    it("keeps the memoized body when remend is a fresh inline object", () => {
      smoothStatus.value = { type: "incomplete", reason: "cancelled" };
      const view = () => (
        <TextMessagePartProvider text="**bold" isRunning={false}>
          <StreamdownTextPrimitive
            defer={false}
            remend={{ linkMode: "text-only" }}
          />
        </TextMessagePartProvider>
      );
      const { rerender } = render(view());
      const calls = remendSpy.tailBoundedRemend.mock.calls.length;
      expect(calls).toBeGreaterThan(0);

      rerender(view());

      expect(remendSpy.tailBoundedRemend).toHaveBeenCalledTimes(calls);
    });

    it("keeps a fenced block mounted while the text grows", () => {
      const pre = ({ node: _, ...p }: any) => (
        <pre data-testid="user-pre" {...p} />
      );
      const code = ({ node: _, ...p }: any) => (
        <code data-testid="user-code" {...p} />
      );
      const view = (lines: number) => (
        <TextMessagePartProvider
          text={`intro\n\n\`\`\`ts\n${Array.from(
            { length: lines },
            (_, index) => `const x${index} = ${index};`,
          ).join("\n")}\n\`\`\``}
          isRunning={false}
        >
          <StreamdownTextPrimitive
            mode="static"
            components={{ pre, code } as StreamdownTextComponents}
          />
        </TextMessagePartProvider>
      );

      const { rerender } = render(view(1));
      const firstPre = screen.getByTestId("user-pre");
      const firstCode = screen.getByTestId("user-code");

      for (let token = 2; token <= 4; token++) rerender(view(token));

      expect(screen.getByTestId("user-pre")).toBe(firstPre);
      expect(screen.getByTestId("user-code")).toBe(firstCode);
      expect(firstCode.textContent).toContain("const x3 = 3;");
    });

    it("accepts intrinsic tag names for pre and code as typed components", () => {
      const components: StreamdownTextComponents = {
        pre: "section",
        code: "span",
      };
      const { container } = render(
        <TextMessagePartProvider
          text={"inline `x`\n\n<pre>raw text</pre>"}
          isRunning={false}
        >
          <StreamdownTextPrimitive mode="static" components={components} />
        </TextMessagePartProvider>,
      );

      expect(container.querySelector("p > span")?.textContent).toBe("x");
      expect(container.querySelector("section")?.textContent).toBe("raw text");
    });

    it("accepts intrinsic tag names for pre and code", () => {
      const SyntaxHighlighter = ({
        code,
        components: { Pre, Code },
      }: SyntaxHighlighterProps) => (
        <Pre data-testid="tag-pre">
          <Code>{code}</Code>
        </Pre>
      );
      render(
        <TextMessagePartProvider text={fencedMarkdown} isRunning={false}>
          <StreamdownTextPrimitive
            mode="static"
            components={
              {
                pre: "section",
                code: "span",
                SyntaxHighlighter,
              } as StreamdownTextComponents
            }
          />
        </TextMessagePartProvider>,
      );

      const wrapper = screen.getByTestId("tag-pre");
      expect(wrapper.tagName).toBe("SECTION");
      expect(wrapper.querySelector("span")?.textContent).toContain(
        "const x = 1;",
      );
    });

    it("renders without throwing when SyntaxHighlighter is provided", () => {
      const SyntaxHighlighter = vi.fn(
        ({ code, language }: SyntaxHighlighterProps) => (
          <div data-testid="highlighter">{`${language}:${code}`}</div>
        ),
      );
      const components = {
        SyntaxHighlighter,
      } as unknown as StreamdownTextComponents;

      expect(() =>
        render(
          <TextMessagePartProvider text={fencedMarkdown} isRunning={false}>
            <StreamdownTextPrimitive components={components} />
          </TextMessagePartProvider>,
        ),
      ).not.toThrow();

      expect(SyntaxHighlighter).toHaveBeenCalled();
      const callArgs = SyntaxHighlighter.mock.calls[0]![0];
      expect(callArgs.language).toBe("ts");
      expect(callArgs.code.trim()).toBe("const x = 1;");
    });

    it("renders without throwing when only CodeHeader is provided", () => {
      const CodeHeader = vi.fn(({ language }: CodeHeaderProps) => (
        <div data-testid="header">{language}</div>
      ));
      const components = { CodeHeader } as unknown as StreamdownTextComponents;

      const { container } = render(
        <TextMessagePartProvider text={fencedMarkdown} isRunning={false}>
          <StreamdownTextPrimitive components={components} />
        </TextMessagePartProvider>,
      );

      expect(CodeHeader).toHaveBeenCalled();
      expect(screen.getByTestId("header").textContent).toBe("ts");
      // Fallback must wrap <code> in <pre> so browsers preserve whitespace.
      expect(container.querySelector("pre > code")).not.toBeNull();
    });

    it("renders without throwing when componentsByLanguage is provided for an unmatched language", () => {
      const PythonHighlighter = vi.fn(() => (
        <div data-testid="python">python</div>
      ));

      const { container } = render(
        <TextMessagePartProvider text={fencedMarkdown} isRunning={false}>
          <StreamdownTextPrimitive
            componentsByLanguage={{
              python: { SyntaxHighlighter: PythonHighlighter },
            }}
          />
        </TextMessagePartProvider>,
      );

      // block is typescript, python config must be ignored and not invoked
      expect(PythonHighlighter).not.toHaveBeenCalled();
      expect(container.querySelector("pre > code")).not.toBeNull();
    });

    it("dispatches to language-specific SyntaxHighlighter", () => {
      const TsHighlighter = vi.fn(({ code }: SyntaxHighlighterProps) => (
        <div data-testid="ts-hl">{code}</div>
      ));
      const FallbackHighlighter = vi.fn(() => (
        <div data-testid="fallback-hl">fallback</div>
      ));

      render(
        <TextMessagePartProvider text={fencedMarkdown} isRunning={false}>
          <StreamdownTextPrimitive
            components={{ SyntaxHighlighter: FallbackHighlighter }}
            componentsByLanguage={{
              ts: { SyntaxHighlighter: TsHighlighter },
            }}
          />
        </TextMessagePartProvider>,
      );

      expect(TsHighlighter).toHaveBeenCalled();
      expect(FallbackHighlighter).not.toHaveBeenCalled();
      expect(screen.getByTestId("ts-hl").textContent?.trim()).toBe(
        "const x = 1;",
      );
    });

    it.each([
      { name: "streaming", isRunning: true, props: {} },
      { name: "static", isRunning: false, props: { mode: "static" as const } },
    ])(
      "passes changed $name fence metadata to the header and pre",
      ({ isRunning, props }) => {
        const CodeHeader = ({ node }: CodeHeaderProps) => (
          <div data-testid="header">
            {String(node?.properties["metastring"])}
          </div>
        );
        const pre = ({ node, ...p }: any) => (
          <pre
            data-testid="user-pre"
            data-meta={String(node?.children[0]?.properties?.metastring)}
            {...p}
          />
        );
        const view = (meta: string) => (
          <TextMessagePartProvider
            text={`\`\`\`ts ${meta}\nconst x = 1;\n\`\`\``}
            isRunning={isRunning}
          >
            <StreamdownTextPrimitive
              {...props}
              components={{ CodeHeader, pre } as StreamdownTextComponents}
            />
          </TextMessagePartProvider>
        );

        const { rerender } = render(view("first.ts"));
        rerender(view("second.ts"));

        expect(screen.getByTestId("header").textContent).toBe("second.ts");
        expect(screen.getByTestId("user-pre").getAttribute("data-meta")).toBe(
          "second.ts",
        );
      },
    );

    const symbolStamp = Symbol.for("stamp");

    it.each([
      {
        name: "non plain",
        key: "stamp",
        data: (parses: number) => ({ stamp: new Date(parses) }),
      },
      {
        name: "cyclic",
        key: "stamp",
        data: (parses: number, node: object) => ({
          stamp: new Date(parses),
          owner: node,
        }),
      },
      {
        name: "symbol keyed",
        key: symbolStamp,
        data: (parses: number) => ({ [symbolStamp]: parses }),
      },
      {
        name: "non-enumerable",
        key: "stamp",
        data: (parses: number) =>
          Object.defineProperty({}, "stamp", { value: parses }),
      },
    ])(
      "hands pre props consumers the latest $name plugin data",
      ({ name, key, data }) => {
        let parses = 0;
        const stampPre = () => (tree: Root) => {
          const walk = (node: Root | RootContent) => {
            if (node.type === "element" && node.tagName === "pre") {
              parses += 1;
              node.data = data(parses, node) as HastElement["data"];
            }
            if ("children" in node) node.children.forEach(walk);
          };
          walk(tree);
        };
        // Streamdown caches unified processors by plugin function name.
        Object.defineProperty(stampPre, "name", { value: `stampPre ${name}` });
        const rehypePlugins = [stampPre] as unknown as NonNullable<
          StreamdownProps["rehypePlugins"]
        >;
        const CodeHeader = () => {
          const stamp = (
            useStreamdownPreProps()?.node?.data as
              | Record<PropertyKey, unknown>
              | undefined
          )?.[key];
          return (
            <div data-testid="stamp">
              {stamp instanceof Date ? stamp.getTime() : String(stamp)}
            </div>
          );
        };
        const view = (tail: string) => (
          <TextMessagePartProvider
            text={`\`\`\`ts\nconst x = 1;\n\`\`\`\n\n${tail}`}
            isRunning={false}
          >
            <StreamdownTextPrimitive
              mode="static"
              rehypePlugins={rehypePlugins}
              components={{ CodeHeader }}
            />
          </TextMessagePartProvider>
        );

        const { rerender } = render(view("first"));
        rerender(view("second"));

        expect(screen.getByTestId("stamp").textContent).toBe(String(parses));
      },
    );

    it("uses a changed language highlighter once the code block re-renders", () => {
      const First = ({ code }: SyntaxHighlighterProps) => (
        <div data-testid="first-hl">{code}</div>
      );
      const Second = ({ code }: SyntaxHighlighterProps) => (
        <div data-testid="second-hl">{code}</div>
      );
      const view = (
        code: string,
        SyntaxHighlighter: ComponentType<SyntaxHighlighterProps>,
      ) => (
        <TextMessagePartProvider
          text={`\`\`\`ts\n${code}\n\`\`\``}
          isRunning={false}
        >
          <StreamdownTextPrimitive
            componentsByLanguage={{ ts: { SyntaxHighlighter } }}
          />
        </TextMessagePartProvider>
      );

      const { rerender } = render(view("const x = 1;", First));
      rerender(view("const x = 2;", Second));

      expect(screen.queryByTestId("first-hl")).toBeNull();
      expect(screen.getByTestId("second-hl").textContent?.trim()).toBe(
        "const x = 2;",
      );
    });

    it.each(["static", "streaming"] as const)(
      "updates SyntaxHighlighter for unchanged text in %s mode",
      (mode) => {
        const First = ({ code }: SyntaxHighlighterProps) => (
          <div data-testid="first-hl">{code}</div>
        );
        const Second = ({ code }: SyntaxHighlighterProps) => (
          <div data-testid="second-hl">{code}</div>
        );
        const view = (
          SyntaxHighlighter: ComponentType<SyntaxHighlighterProps>,
        ) => (
          <TextMessagePartProvider
            text={"```ts\nconst x = 1;\n```"}
            isRunning={false}
          >
            <StreamdownTextPrimitive
              mode={mode}
              components={{ SyntaxHighlighter } as StreamdownTextComponents}
            />
          </TextMessagePartProvider>
        );

        const { rerender } = render(view(First));
        expect(screen.getByTestId("first-hl")).toBeTruthy();
        rerender(view(Second));

        expect(screen.queryByTestId("first-hl")).toBeNull();
        expect(screen.getByTestId("second-hl").textContent?.trim()).toBe(
          "const x = 1;",
        );
      },
    );

    it.each(["static", "streaming"] as const)(
      "updates CodeHeader for unchanged text in %s mode",
      (mode) => {
        const First = () => <div data-testid="first-header">first</div>;
        const Second = () => <div data-testid="second-header">second</div>;
        const view = (CodeHeader: ComponentType<CodeHeaderProps>) => (
          <TextMessagePartProvider
            text={"```ts\nconst x = 1;\n```"}
            isRunning={false}
          >
            <StreamdownTextPrimitive
              mode={mode}
              components={{ CodeHeader } as StreamdownTextComponents}
            />
          </TextMessagePartProvider>
        );

        const { rerender } = render(view(First));
        expect(screen.getByTestId("first-header")).toBeTruthy();
        rerender(view(Second));

        expect(screen.queryByTestId("first-header")).toBeNull();
        expect(screen.getByTestId("second-header")).toBeTruthy();
      },
    );

    it.each(["static", "streaming"] as const)(
      "updates a language override for unchanged text in %s mode",
      (mode) => {
        const First = ({ code }: SyntaxHighlighterProps) => (
          <div data-testid="first-language-hl">{code}</div>
        );
        const Second = ({ code }: SyntaxHighlighterProps) => (
          <div data-testid="second-language-hl">{code}</div>
        );
        const view = (
          SyntaxHighlighter: ComponentType<SyntaxHighlighterProps>,
        ) => (
          <TextMessagePartProvider
            text={"```ts\nconst x = 1;\n```"}
            isRunning={false}
          >
            <StreamdownTextPrimitive
              mode={mode}
              componentsByLanguage={{ ts: { SyntaxHighlighter } }}
            />
          </TextMessagePartProvider>
        );

        const { rerender } = render(view(First));
        expect(screen.getByTestId("first-language-hl")).toBeTruthy();
        rerender(view(Second));

        expect(screen.queryByTestId("first-language-hl")).toBeNull();
        expect(
          screen.getByTestId("second-language-hl").textContent?.trim(),
        ).toBe("const x = 1;");
      },
    );

    it("swaps a highlighter in place and leaves the rest of the message mounted", () => {
      const mounts = { py: 0 };
      const First = ({ code }: SyntaxHighlighterProps) => (
        <div data-testid="first-ts">{code}</div>
      );
      const Second = ({ code }: SyntaxHighlighterProps) => (
        <div data-testid="second-ts">{code}</div>
      );
      const Py = ({ code }: SyntaxHighlighterProps) => {
        useState(() => (mounts.py += 1));
        return <div data-testid="py">{code}</div>;
      };
      const view = (ts: ComponentType<SyntaxHighlighterProps>) => (
        <TextMessagePartProvider
          text={"intro\n\n```ts\nconst x = 1;\n```\n\n```py\nx = 1\n```"}
          isRunning={false}
        >
          <StreamdownTextPrimitive
            componentsByLanguage={{
              ts: { SyntaxHighlighter: ts },
              py: { SyntaxHighlighter: Py },
            }}
          />
        </TextMessagePartProvider>
      );

      const { container, rerender } = render(view(First));
      const body = container.querySelector("[data-status] > div");
      const paragraph = screen.getByText("intro");
      const py = screen.getByTestId("py");
      expect(mounts.py).toBe(1);

      rerender(view(Second));

      expect(screen.queryByTestId("first-ts")).toBeNull();
      expect(screen.getByTestId("second-ts").textContent?.trim()).toBe(
        "const x = 1;",
      );
      expect(container.querySelector("[data-status] > div")).toBe(body);
      expect(screen.getByText("intro")).toBe(paragraph);
      expect(screen.getByTestId("py")).toBe(py);
      expect(mounts.py).toBe(1);
    });
  });
});
