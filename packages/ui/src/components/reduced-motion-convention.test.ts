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
  "attachment.shared.tsx": 1,
  "canvas-split.tsx": 2,
  "chart.tsx": 1,
  "chat-panel.tsx": 2,
  "code-diff.tsx": 1,
  "code-runner.tsx": 2,
  "composer.tsx": 1,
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
  "markdown-text.tsx": 2,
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
  "reasoning.tsx": 2,
  "recommendation-card.tsx": 1,
  "research-report.tsx": 1,
  "reviewable-diff.tsx": 1,
  "score-breakdown.tsx": 1,
  "scroll-anchor.tsx": 1,
  "streaming-text.tsx": 1,
  "subagent-list.tsx": 2,
  "thinking-indicator.tsx": 1,
  "thread-list.aui.tsx": 1,
  "thread.aui.tsx": 14,
  "tool-call.tsx": 2,
  "tool-fallback.aui.tsx": 1,
  "tool-group.tsx": 1,
  "tool-timeline.tsx": 1,
  "trace-waterfall.tsx": 2,
  "voice-conversation.tsx": 2,
};

const isUnguarded = (classes: string) => {
  const tokens = classes.split(/\s+/).map((token) => {
    const parts = token.split(":");
    return { variants: parts.slice(0, -1), utility: parts.at(-1) ?? "" };
  });
  const animates = tokens.some(
    ({ variants, utility }) =>
      utility.startsWith("animate-") &&
      utility !== "animate-none" &&
      !variants.includes("motion-safe"),
  );
  const stops = tokens.some(
    ({ variants, utility }) =>
      variants.includes("motion-reduce") &&
      (utility === "animate-none" || utility === "hidden"),
  );
  return animates && !stops;
};

const isClassExpression = (node: ts.Node) =>
  (ts.isJsxAttribute(node) && node.name.getText() === "className") ||
  (ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    ["cn", "cva"].includes(node.expression.text));

const isStringPart = (
  node: ts.Node,
): node is
  | ts.StringLiteral
  | ts.NoSubstitutionTemplateLiteral
  | ts.TemplateLiteralToken =>
  ts.isStringLiteral(node) ||
  ts.isNoSubstitutionTemplateLiteral(node) ||
  ts.isTemplateLiteralToken(node);

const strings = (node: ts.Node): string[] =>
  isStringPart(node) ? [node.text] : node.getChildren().flatMap(strings);

// A guard in one cn() argument covers an animation in another, so each
// className attribute, cn() or cva() call is checked as a whole; a string
// outside all of them is checked on its own.
const unguardedCount = (file: string) => {
  let count = 0;
  const visit = (node: ts.Node) => {
    if (isClassExpression(node) || isStringPart(node)) {
      if (isUnguarded(strings(node).join(" "))) count++;
      return;
    }
    node.getChildren().forEach(visit);
  };
  visit(
    ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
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
      .map((name) => [name, unguardedCount(join(elements, name))] as const)
      .filter(([, count]) => count > 0),
  );

  expect(counts).toEqual(allowlist);
});
