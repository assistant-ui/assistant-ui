import { describe, it, expect } from "vitest";
import jscodeshift, { type API } from "jscodeshift";
import transform from "../primitive-if-to-aui-if";

const j = jscodeshift.withParser("tsx");

function applyTransform(source: string): string | null {
  const fileInfo = {
    path: "test.tsx",
    source,
  };

  const api: API = {
    jscodeshift: j,
    j,
    stats: () => {},
    report: () => {},
  };

  return transform(fileInfo, api, {});
}

describe("primitive-if-to-aui-if", () => {
  it.each([
    ["ThreadPrimitive.If empty", "s.thread.isEmpty"],
    ["ThreadPrimitive.If empty={false}", "!s.thread.isEmpty"],
    ["ThreadPrimitive.If running", "s.thread.isRunning"],
    ["ThreadPrimitive.If running={false}", "!s.thread.isRunning"],
    ["ThreadPrimitive.If disabled", "s.thread.isDisabled"],
    ["ThreadPrimitive.Empty", "s.thread.isEmpty"],
    ["MessagePrimitive.If user", 's.message.role === "user"'],
    ["MessagePrimitive.If assistant", 's.message.role === "assistant"'],
    ["MessagePrimitive.If copied", "s.message.isCopied"],
    ["MessagePrimitive.If copied={false}", "!s.message.isCopied"],
    ["MessagePrimitive.If speaking", "s.message.speech != null"],
    ["MessagePrimitive.If speaking={false}", "!(s.message.speech != null)"],
    ["MessagePrimitive.If last", "s.message.isLast"],
    ["MessagePrimitive.If hasBranches", "s.message.branchCount >= 2"],
    [
      "MessagePrimitive.If hasAttachments",
      's.message.role === "user" && !!s.message.attachments?.length',
    ],
    ["MessagePrimitive.If hasContent", "s.message.parts.length > 0"],
    [
      "MessagePrimitive.If lastOrHover",
      "s.message.isHovering || s.message.isLast",
    ],
    ["MessagePrimitive.If user={false}", 's.message.role !== "user"'],
    ["MessagePrimitive.If assistant={false}", 's.message.role !== "assistant"'],
    ["MessagePrimitive.If system={false}", 's.message.role !== "system"'],
    ["ComposerPrimitive.If editing", "s.composer.isEditing"],
    ["ComposerPrimitive.If editing={false}", "!s.composer.isEditing"],
    ["ComposerPrimitive.If dictation", "s.composer.dictation != null"],
  ])("should migrate <%s> to AuiIf", (opening, condition) => {
    const tag = opening.split(" ")[0];
    const source = (element: string, imports: string) => `
import { ThreadPrimitive, MessagePrimitive, ComposerPrimitive${imports} } from "@assistant-ui/react";

function MyComponent() {
  return (
    ${element}
  );
}
`;

    expect(
      applyTransform(
        source(
          `<${opening}>
      <div>Content</div>
    </${tag}>`,
          "",
        ),
      ),
    ).toBe(
      source(
        `<AuiIf condition={(s) => ${condition}}>
      <div>Content</div>
    </AuiIf>`,
        ", AuiIf",
      ),
    );
  });

  it("should handle self-closing elements", () => {
    const source = (element: string, imports: string) => `
import { ThreadPrimitive${imports} } from "@assistant-ui/react";

function MyComponent() {
  return ${element};
}
`;

    expect(applyTransform(source("<ThreadPrimitive.If empty />", ""))).toBe(
      source("<AuiIf condition={(s) => s.thread.isEmpty} />", ", AuiIf"),
    );
  });

  // ── Edge cases ─────────────────────────────────────────────────────

  describe("edge cases", () => {
    it("should not add duplicate AuiIf import if already present", () => {
      const input = `
import { ThreadPrimitive, AuiIf } from "@assistant-ui/react";

function MyComponent() {
  return (
    <ThreadPrimitive.If empty>
      <div>Empty</div>
    </ThreadPrimitive.If>
  );
}
`;

      const expected = `
import { ThreadPrimitive, AuiIf } from "@assistant-ui/react";

function MyComponent() {
  return (
    <AuiIf condition={(s) => s.thread.isEmpty}>
      <div>Empty</div>
    </AuiIf>
  );
}
`;

      expect(applyTransform(input)?.trim()).toBe(expected.trim());
    });

    it("should handle multiple Primitive.If in the same file", () => {
      const input = `
import { ThreadPrimitive, MessagePrimitive } from "@assistant-ui/react";

function MyComponent() {
  return (
    <>
      <ThreadPrimitive.If running>
        <div>Running</div>
      </ThreadPrimitive.If>
      <MessagePrimitive.If user>
        <div>User</div>
      </MessagePrimitive.If>
    </>
  );
}
`;

      const expected = `
import { ThreadPrimitive, MessagePrimitive, AuiIf } from "@assistant-ui/react";

function MyComponent() {
  return (
    <>
      <AuiIf condition={(s) => s.thread.isRunning}>
        <div>Running</div>
      </AuiIf>
      <AuiIf condition={(s) => s.message.role === "user"}>
        <div>User</div>
      </AuiIf>
    </>
  );
}
`;

      expect(applyTransform(input)?.trim()).toBe(expected.trim());
    });

    it("should not transform if no @assistant-ui import", () => {
      const input = `
function MyComponent() {
  return (
    <ThreadPrimitive.If empty>
      <div>Empty</div>
    </ThreadPrimitive.If>
  );
}
`;

      expect(applyTransform(input)).toBe(null);
    });

    it("should not transform non-If member expressions", () => {
      const input = `
import { ThreadPrimitive } from "@assistant-ui/react";

function MyComponent() {
  return (
    <ThreadPrimitive.Root>
      <div>Hello</div>
    </ThreadPrimitive.Root>
  );
}
`;

      expect(applyTransform(input)).toBe(null);
    });

    it("should handle multiple props combined into a single condition", () => {
      const input = `
import { ThreadPrimitive } from "@assistant-ui/react";

function MyComponent() {
  return (
    <ThreadPrimitive.If empty running={false}>
      <div>Empty and not running</div>
    </ThreadPrimitive.If>
  );
}
`;

      const expected = `
import { ThreadPrimitive, AuiIf } from "@assistant-ui/react";

function MyComponent() {
  return (
    <AuiIf condition={(s) => s.thread.isEmpty && !s.thread.isRunning}>
      <div>Empty and not running</div>
    </AuiIf>
  );
}
`;

      expect(applyTransform(input)?.trim()).toBe(expected.trim());
    });
  });
});

describe("elements that cannot be migrated stay intact", () => {
  it.each([
    [
      "spread attributes",
      `<ThreadPrimitive.If {...props}>
      <div>Content</div>
    </ThreadPrimitive.If>`,
    ],
    [
      "unknown props",
      `<MessagePrimitive.If user asChild>
      <div>Content</div>
    </MessagePrimitive.If>`,
    ],
    [
      "no props",
      `<ThreadPrimitive.If>
      <div>Content</div>
    </ThreadPrimitive.If>`,
    ],
    [
      "dynamic prop values",
      `<ThreadPrimitive.If running={someFlag}>
      <div>Content</div>
    </ThreadPrimitive.If>`,
    ],
    [
      "namespaced attributes",
      `<ThreadPrimitive.If empty xml:lang="en">
      <div>Content</div>
    </ThreadPrimitive.If>`,
    ],
    [
      "fixed-condition components with props",
      `<ThreadPrimitive.Empty asChild>
      <div>Content</div>
    </ThreadPrimitive.Empty>`,
    ],
  ])("leaves an element with %s unchanged", (_label, jsx) => {
    const input = `
import { ThreadPrimitive, MessagePrimitive } from "@assistant-ui/react";

function MyComponent({ someFlag }: { someFlag: boolean }) {
  return (
    ${jsx}
  );
}
`;

    expect(applyTransform(input)).toBeNull();
  });

  it("converts only the migratable element and keeps the output parseable", () => {
    const input = `
import { ThreadPrimitive } from "@assistant-ui/react";

function MyComponent(props: Record<string, unknown>) {
  return (
    <>
      <ThreadPrimitive.If empty>
        <div>Empty</div>
      </ThreadPrimitive.If>
      <ThreadPrimitive.If {...props}>
        <div>Dynamic</div>
      </ThreadPrimitive.If>
    </>
  );
}
`;

    const output = applyTransform(input);
    expect(output).not.toBeNull();
    expect(() => j(output!)).not.toThrow();
    expect(output).toContain("</AuiIf>");
    expect(output).toContain("</ThreadPrimitive.If>");
    expect(output).toContain("<ThreadPrimitive.If {...props}>");
  });
});

describe("null literal prop values", () => {
  it("maps submittedFeedback={null} to the null comparison", () => {
    const input = `
import { MessagePrimitive } from "@assistant-ui/react";

function MyComponent() {
  return (
    <MessagePrimitive.If submittedFeedback={null}>
      <div>Content</div>
    </MessagePrimitive.If>
  );
}
`;

    const output = applyTransform(input);
    expect(output).toContain(
      "(s.message.metadata.submittedFeedback?.type ?? null) === null",
    );
  });
});

describe("condition semantics", () => {
  const compileCondition = (jsx: string) => {
    const output = applyTransform(`
import { MessagePrimitive, ComposerPrimitive } from "@assistant-ui/react";

const view = ${jsx};
`);
    const arrow = j(output!).find(j.ArrowFunctionExpression).nodes()[0]!;
    return new Function("s", `return ${j(arrow.body).toSource()};`) as (
      s: unknown,
    ) => boolean;
  };

  it.each(["hasBranches", "lastOrHover"])(
    "keeps %s={false} unconditional",
    (filter) => {
      const condition = compileCondition(
        `<MessagePrimitive.If ${filter}={false} />`,
      );

      for (const branchCount of [1, 2]) {
        for (const isLast of [false, true]) {
          for (const isHovering of [false, true]) {
            expect(
              condition({ message: { branchCount, isLast, isHovering } }),
            ).toBe(true);
          }
        }
      }
    },
  );

  it.each(["hasBranches", "lastOrHover"])(
    "keeps the role filter when %s={false}",
    (filter) => {
      const condition = compileCondition(
        `<MessagePrimitive.If ${filter}={false} assistant />`,
      );
      const message = { branchCount: 1, isLast: false, isHovering: false };

      expect(condition({ message: { ...message, role: "assistant" } })).toBe(
        true,
      );
      expect(condition({ message: { ...message, role: "user" } })).toBe(false);
    },
  );

  it.each([
    {
      jsx: "<MessagePrimitive.If speaking={false} />",
      hidden: { message: { speech: { status: "running" } } },
      visible: { message: { speech: null } },
    },
    {
      jsx: "<ComposerPrimitive.If dictation={false} />",
      hidden: { composer: { dictation: { status: "running" } } },
      visible: { composer: { dictation: null } },
    },
    {
      jsx: "<MessagePrimitive.If hasContent={false} />",
      hidden: { message: { parts: [{}] } },
      visible: { message: { parts: [] } },
    },
    {
      jsx: "<MessagePrimitive.If lastOrHover copied />",
      hidden: { message: { isHovering: true, isLast: false, isCopied: false } },
      visible: { message: { isHovering: true, isLast: false, isCopied: true } },
    },
    {
      jsx: "<MessagePrimitive.If hasAttachments={false} copied />",
      hidden: { message: { role: "assistant", isCopied: false } },
      visible: { message: { role: "assistant", isCopied: true } },
    },
  ])("keeps every filter in $jsx", ({ jsx, hidden, visible }) => {
    const condition = compileCondition(jsx);

    expect(condition(hidden)).toBe(false);
    expect(condition(visible)).toBe(true);
  });
});

describe("conditional import bindings", () => {
  it("adds AuiIf to the primitive's module when another package is imported later", () => {
    const output =
      applyTransform(`import { ThreadPrimitive } from "@assistant-ui/react";
import { MarkdownTextPrimitive } from "@assistant-ui/react-markdown";
export const Empty = () => <ThreadPrimitive.If empty><MarkdownTextPrimitive /></ThreadPrimitive.If>;`)!;
    expect(output).toContain(
      'import { ThreadPrimitive, AuiIf } from "@assistant-ui/react"',
    );
    expect(output).toContain(
      'import { MarkdownTextPrimitive } from "@assistant-ui/react-markdown"',
    );
  });

  it("uses an existing value import's local alias for both tags", () => {
    const output =
      applyTransform(`import { ThreadPrimitive, AuiIf as If } from "@assistant-ui/react";
export const Empty = () => <ThreadPrimitive.If empty>Empty</ThreadPrimitive.If>;`)!;
    expect(output).toContain("<If condition=");
    expect(output).toContain("</If>");
    expect(
      j(output)
        .find(j.ImportSpecifier, { imported: { name: "AuiIf" } })
        .size(),
    ).toBe(1);
  });

  it.each([
    'import type { AuiIf } from "@assistant-ui/react";',
    'import { type AuiIf } from "@assistant-ui/react";',
    'import { AuiIf } from "./custom-if";',
    'import { Other as AuiIf } from "@assistant-ui/react";',
  ])(
    "keeps a separate value binding when the name is occupied: %s",
    (declaration) => {
      const output =
        applyTransform(`import { ThreadPrimitive } from "@assistant-ui/react";
${declaration}
export const Empty = () => <ThreadPrimitive.Empty>Empty</ThreadPrimitive.Empty>;`)!;
      expect(output).toContain("AuiIf as AuiIf1");
      expect(output).toContain("<AuiIf1 condition=");
      expect(output).toContain("</AuiIf1>");
      expect(output).toContain(declaration);
    },
  );

  it("does not append a value component to a later type-only import", () => {
    const output =
      applyTransform(`import { ThreadPrimitive } from "@assistant-ui/react";
import type { ThreadMessage } from "@assistant-ui/react";
export const Empty = () => <ThreadPrimitive.If empty />;`)!;
    expect(output).toContain(
      'import { ThreadPrimitive, AuiIf } from "@assistant-ui/react"',
    );
    expect(output).toContain(
      'import type { ThreadMessage } from "@assistant-ui/react"',
    );
  });

  it("avoids shadowed aliases and reuses the fresh binding for multiple elements", () => {
    const output =
      applyTransform(`import { ThreadPrimitive, AuiIf as If } from "@assistant-ui/react";
export function Empty(If, AuiIf) {
  return <ThreadPrimitive.If empty><ThreadPrimitive.Empty /></ThreadPrimitive.If>;
}`)!;
    expect(output).toContain("AuiIf as AuiIf1");
    expect(output.match(/<AuiIf1 condition=/g)).toHaveLength(2);
    expect(output).toContain("</AuiIf1>");
    expect(
      j(output)
        .find(j.ImportSpecifier, { imported: { name: "AuiIf" } })
        .size(),
    ).toBe(2);
    expect(applyTransform(output)).toBeNull();
  });

  it("keeps namespace imports intact", () => {
    const output =
      applyTransform(`import { ThreadPrimitive } from "@assistant-ui/react";
import * as primitives from "@assistant-ui/react";
export const Empty = () => <ThreadPrimitive.If empty />;`)!;
    expect(output).toContain(
      'import { ThreadPrimitive, AuiIf } from "@assistant-ui/react"',
    );
    expect(output).toContain(
      'import * as primitives from "@assistant-ui/react"',
    );
    expect(() => j(output)).not.toThrow();
  });

  it("uses a component name when an existing alias starts with lowercase", () => {
    const output =
      applyTransform(`import { ThreadPrimitive, AuiIf as conditional } from "@assistant-ui/react";
export const Empty = () => <ThreadPrimitive.If empty />;`)!;
    expect(output).toContain("<AuiIf1 condition=");
    expect(output).toContain("AuiIf as conditional");
    expect(
      j(output)
        .find(j.ImportSpecifier, { local: { name: "AuiIf1" } })
        .size(),
    ).toBe(1);
  });

  it("resolves aliased primitives without migrating their shadowed names", () => {
    const output =
      applyTransform(`import { ThreadPrimitive as Thread } from "@assistant-ui/react";
export const Empty = () => <Thread.If empty />;
export const Custom = (Thread) => <Thread.If empty />;`)!;
    expect(output).toContain("export const Empty = () => <AuiIf condition=");
    expect(output).toContain(
      "export const Custom = (Thread) => <Thread.If empty />;",
    );
  });
});
