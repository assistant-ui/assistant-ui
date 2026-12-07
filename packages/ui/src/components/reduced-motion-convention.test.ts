// @vitest-environment node
/// <reference types="node" />

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const elements = join(here, "react/assistant-ui/elements");

// Element files whose animations predate this check, mapped to how many class
// expressions in each still animate under reduced motion. Guarding one lowers
// its count; an animation that should keep moving stays listed with a reason.
const allowlist: Record<string, number> = {
  // The assistant-modal, reasoning.tsx and tool-group.aui.tsx counts include
  // state-scoped animations (data-*, group-data-*) that were counted as guarded
  // until the check matched guards to their state variants.
  "assistant-modal.aui.radix.tsx": 1,
  "assistant-modal.aui.tsx": 1,
  "attachment.shared.tsx": 1,
  "canvas-split.tsx": 2,
  "chart.tsx": 1,
  "chat-panel.tsx": 2,
  "code-diff.tsx": 1,
  "code-runner.tsx": 2,
  "confidence-marker.tsx": 1,
  "connection-state.tsx": 1,
  "conversation-search.tsx": 1,
  "draft-restore.tsx": 1,
  "elicitation-form.tsx": 1,
  "feedback-dialog.tsx": 1,
  "file-tree.tsx": 1,
  "flow-graph.tsx": 1,
  "generative-ui.tsx": 1,
  "image.tsx": 5,
  "launcher-bubble.tsx": 1,
  "math-block.tsx": 1,
  "mcp-config.shared.tsx": 1,
  "mcp-server-panel.tsx": 2,
  "memory-chips.tsx": 1,
  "mermaid-diagram.tsx": 2,
  "message-attachment.tsx": 1,
  "message-queue.tsx": 1,
  "message-timing.tsx": 1,
  "onboarding.tsx": 1,
  "permission-grant.tsx": 2,
  "quote-reply.tsx": 2,
  "reasoning-panel.tsx": 2,
  "reasoning.tsx": 4,
  "recommendation-card.tsx": 1,
  "research-report.tsx": 1,
  "reviewable-diff.tsx": 1,
  "score-breakdown.tsx": 1,
  "scroll-anchor.tsx": 1,
  "streaming-text.tsx": 1,
  "subagent-list.tsx": 2,
  "thinking-indicator.tsx": 1,
  // The history skeleton fades in after a 150ms delay so a fast load never
  // shows it; animate-none would show it at once and make it flash.
  "thread.aui.tsx": 1,
  "tool-call.tsx": 2,
  "tool-group.aui.tsx": 1,
  "tool-group.tsx": 1,
  "tool-timeline.tsx": 1,
  "trace-waterfall.tsx": 2,
  "voice-conversation.tsx": 2,
};

const tokens = (classes: string) =>
  classes.split(/\s+/).map((token) => {
    const parts = token.split(":");
    return { variants: parts.slice(0, -1), utility: parts.at(-1) ?? "" };
  });

const animations = (classes: string) =>
  tokens(classes).filter(
    ({ variants, utility }) =>
      utility.startsWith("animate-") &&
      utility !== "animate-none" &&
      !variants.includes("motion-safe"),
  );

const stops = (classes: string) =>
  tokens(classes)
    .filter(
      ({ variants, utility }) =>
        variants.includes("motion-reduce") &&
        (utility === "animate-none" || utility === "hidden"),
    )
    .map(({ variants }) => variants.filter((v) => v !== "motion-reduce"));

// A data-* or aria-* variant adds an attribute selector (group-* and peer-*
// ones too: their [data-…] sits outside the :where()),
// so `data-[state=open]:animate-in` outranks a plain
// `motion-reduce:animate-none`. A guard therefore has to carry the same
// element-state variants, and none the animation lacks.
const isElementState = (variant: string) =>
  /^((group|peer)-)?(data|aria)-/.test(variant);

const covers = (guard: string[], animation: string[]) =>
  guard.every((v) => animation.includes(v)) &&
  animation.filter(isElementState).every((v) => guard.includes(v));

const isClassExpression = (node: ts.Node) =>
  (ts.isJsxAttribute(node) && node.name.getText() === "className") ||
  (ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    ["cn", "cva"].includes(node.expression.text));

type StringPart =
  | ts.StringLiteral
  | ts.NoSubstitutionTemplateLiteral
  | ts.TemplateLiteralToken;

const isStringPart = (node: ts.Node): node is StringPart =>
  ts.isStringLiteral(node) ||
  ts.isNoSubstitutionTemplateLiteral(node) ||
  ts.isTemplateLiteralToken(node);

const stringParts = (node: ts.Node): StringPart[] =>
  isStringPart(node) ? [node] : node.getChildren().flatMap(stringParts);

const logicalOperators = [
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
];

const isBranch = (node: ts.Node) =>
  ts.isConditionalExpression(node.parent) ||
  ts.isPropertyAssignment(node.parent) ||
  (ts.isBinaryExpression(node.parent) &&
    logicalOperators.includes(node.parent.operatorToken.kind));

const branchesOf = (node: ts.Node, root: ts.Node) => {
  const branches: ts.Node[] = [];
  for (let current = node; current !== root; current = current.parent) {
    if (isBranch(current)) branches.push(current);
  }
  return branches;
};

// A guard covers an animation only when every conditional branch around the
// guard also surrounds the animation, so an unconditional guard in one cn()
// argument covers the others and a guard in a sibling branch covers nothing.
const isUnguarded = (root: ts.Node) => {
  const parts = stringParts(root).map((node) => ({
    text: node.text,
    branches: branchesOf(node, root),
  }));
  const guards = parts.flatMap((part) =>
    stops(part.text).map((variants) => ({ variants, branches: part.branches })),
  );
  return parts.some((part) =>
    animations(part.text).some(
      (animation) =>
        !guards.some(
          (guard) =>
            guard.branches.every((branch) => part.branches.includes(branch)) &&
            covers(guard.variants, animation.variants),
        ),
    ),
  );
};

// Each className attribute, cn() or cva() call is checked as a whole; a string
// outside all of them is checked on its own.
const unguardedCount = (code: string) => {
  let count = 0;
  const visit = (node: ts.Node) => {
    if (isClassExpression(node) || isStringPart(node)) {
      if (isUnguarded(node)) count++;
      return;
    }
    node.getChildren().forEach(visit);
  };
  visit(
    ts.createSourceFile(
      "element.tsx",
      code,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    ),
  );
  return count;
};

it("stops element animations under prefers-reduced-motion", () => {
  const counts = Object.fromEntries(
    readdirSync(elements)
      .filter((name) => /\.tsx?$/.test(name) && !name.includes(".test."))
      .map(
        (name) =>
          [
            name,
            unguardedCount(readFileSync(join(elements, name), "utf8")),
          ] as const,
      )
      .filter(([, count]) => count > 0),
  );

  expect(counts).toEqual(allowlist);
});

it("ignores a guard in a sibling branch", () => {
  const code = `<span className={cn(
    "size-2.5",
    state === "idle" && "bg-muted-foreground motion-reduce:animate-none",
    state === "connecting" && "animate-pulse bg-amber-500",
  )} />`;

  expect(unguardedCount(code)).toBe(1);
});

it("lets an unconditional guard cover another cn() argument", () => {
  const code = `<span className={cn(
    "size-1.5 motion-reduce:animate-none",
    state === "working" ? "animate-pulse bg-blue-500" : "border",
  )} />`;

  expect(unguardedCount(code)).toBe(0);
});

it("needs a state-scoped guard for a state-scoped animation", () => {
  const plain = `<div className="data-[state=open]:animate-in data-[state=closed]:animate-out motion-reduce:animate-none" />`;
  const scoped = `<div className="data-[state=open]:animate-in data-[state=closed]:animate-out motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none" />`;
  const halfScoped = `<div className="data-[state=open]:animate-in data-[state=closed]:animate-out motion-reduce:data-[state=open]:animate-none" />`;

  expect(unguardedCount(plain)).toBe(1);
  expect(unguardedCount(scoped)).toBe(0);
  expect(unguardedCount(halfScoped)).toBe(1);
});

it("does not let a state-scoped guard cover an unscoped animation", () => {
  const code = `<span className="animate-pulse motion-reduce:data-[state=open]:animate-none" />`;

  expect(unguardedCount(code)).toBe(1);
});
