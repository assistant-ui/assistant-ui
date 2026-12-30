import { cleanup, render, screen } from "@testing-library/react";
import { TerminalIcon } from "lucide-react";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { AgentPlan } from "../elements/agent-plan";
import { AgentStatus, type AgentState } from "../elements/agent-status";
import { ApprovalCard } from "../elements/approval-card";
import { Chart } from "../elements/chart";
import {
  ChatPanelAssistantMessage,
  ChatPanelUserMessage,
} from "../elements/chat-panel";
import { CheckpointHistory } from "../elements/checkpoint-history";
import { CodeDiff } from "../elements/code-diff";
import { CommandPalette } from "../elements/command-palette";
import { ComposerInput } from "../elements/composer";
import { ComputerUse } from "../elements/computer-use";
import { ContextBreakdown } from "../elements/context-breakdown";
import { CostMeter } from "../elements/cost-meter";
import { DataTable } from "../elements/data-table";
import { DocumentReference } from "../elements/document-reference";
import { EditMessage } from "../elements/edit-message";
import { FeedbackDialog } from "../elements/feedback-dialog";
import { File } from "../elements/file";
import { FileTree } from "../elements/file-tree";
import { FlowGraph } from "../elements/flow-graph";
import { GeoMap } from "../elements/geo-map";
import { JobProgress } from "../elements/job-progress";
import { LauncherBubble } from "../elements/launcher-bubble";
import { LinkPreview } from "../elements/link-preview";
import { GenerationLoader } from "../elements/loading-state";
import { ImageGallery } from "../elements/image-gallery";
import { MapAnswer } from "../elements/map-answer";
import { MathBlock } from "../elements/math-block";
import { McpServerPanel } from "../elements/mcp-server-panel";
import { AudioPlayer } from "../elements/media-player";
import { MessagePair } from "../elements/message-pair";
import { MobileComposer } from "../elements/mobile-composer";
import { ModelPicker } from "../elements/model-picker";
import { Onboarding } from "../elements/onboarding";
import { OptionList } from "../elements/option-list";
import { PermissionGrant } from "../elements/permission-grant";
import { PromptLibrary } from "../elements/prompt-library";
import { QuestionFlow } from "../elements/question-flow";
import { QuotaBanner } from "../elements/quota-banner";
import { ReadAloud } from "../elements/read-aloud";
import { ReasoningEffort } from "../elements/reasoning-effort";
import { ReasoningPanel } from "../elements/reasoning-panel";
import { ResearchReport } from "../elements/research-report";
import { RetrievalChunks } from "../elements/retrieval-chunks";
import { ReviewableDiff } from "../elements/reviewable-diff";
import { ScoreBreakdown } from "../elements/score-breakdown";
import { SettingsPanel } from "../elements/settings-panel";
import { SharedConversation } from "../elements/shared-conversation";
import { SpecSheet } from "../elements/spec-sheet";
import { StreamingText } from "../elements/streaming-text";
import { SubagentList } from "../elements/subagent-list";
import { TerminalBlock } from "../elements/terminal-block";
import { ThreadList } from "../elements/thread-list";
import { Timeline } from "../elements/timeline";
import { ThinkingIndicator } from "../elements/thinking-indicator";
import { TodoList } from "../elements/todo-list";
import { ToolCall } from "../elements/tool-call";
import { ToolTimeline } from "../elements/tool-timeline";
import { TraceWaterfall } from "../elements/trace-waterfall";
import { VoiceConversation } from "../elements/voice-conversation";
import { WebSearch } from "../elements/web-search";

/**
 * A caller drives these from its own state, so every numeric prop is rendered
 * at values a caller can actually reach. `n` stands in for whatever the element
 * treats as a position or a count, and `items` for how many rows it was given.
 */
type Case = (n: number, items: number) => ReactElement;

const list = <T,>(items: number, make: (i: number) => T) =>
  Array.from({ length: items }, (_, i) => make(i));

const CASES: Record<string, Case> = {
  "agent-plan": (n, items) => (
    <AgentPlan steps={list(items, (i) => `step ${i}`)} activeIndex={n} />
  ),
  chart: (n, items) => (
    <Chart
      label="Latency"
      value="180ms"
      points={list(items, (i) => i * 3)}
      visibleCount={n}
    />
  ),
  "command-palette": (_n, items) => (
    <CommandPalette
      commands={list(items, (i) => ({
        id: `c${i}`,
        label: `Command ${i}`,
        group: "Thread",
        keys: ["⌘K"],
      }))}
      query={"q".repeat(200)}
      activeId="c0"
    />
  ),
  "computer-use": (n, items) => (
    <ComputerUse
      url="example.com"
      steps={list(items, (i) => ({
        id: `s${i}`,
        action: "click",
        target: "Button",
        x: 10,
        y: 10,
      }))}
      activeIndex={n}
    >
      <div />
    </ComputerUse>
  ),
  "context-breakdown": (n, items) => (
    <ContextBreakdown
      segments={list(items, (i) => ({
        label: `seg ${i}`,
        tokens: 4000,
        tint: "bg-blue-500",
      }))}
      limit={n}
    />
  ),
  "cost-meter": (n, items) => (
    <CostMeter
      runCost="$0.10"
      sessionCost="$1.00"
      lines={list(items, (i) => ({
        model: `m${i}`,
        inputTokens: 10,
        outputTokens: 10,
        cost: "$0.01",
        share: n,
      }))}
    />
  ),
  "data-table": (n, items) => (
    <DataTable
      caption="Rows"
      columns={[
        { key: "name", label: "Name", priority: "primary" },
        {
          key: "count",
          label: "Count",
          format: { kind: "number", decimals: n },
        },
        {
          key: "share",
          label: "Share",
          format: { kind: "percent", decimals: n },
        },
      ]}
      rows={list(items, (i) => ({
        id: `r${i}`,
        name: `Row ${i}`,
        count: i * n,
        share: i / 10,
      }))}
      rowKey="id"
    />
  ),
  "document-reference": (n, items) => (
    <DocumentReference
      title="Spec"
      pages={items}
      anchors={list(items, (i) => ({ page: i, quote: "q".repeat(300) }))}
      activePage={n}
      onJump={() => undefined}
    />
  ),
  "feedback-dialog": (_n, items) => (
    <FeedbackDialog
      reasons={list(items, (i) => `reason ${i}`)}
      selected={[]}
      note=""
      sent={false}
    />
  ),
  "file-tree": (n, items) => (
    <FileTree
      nodes={list(items, (i) => ({
        path: `p${i}`,
        name: `n${i}`,
        depth: 0,
        kind: "file" as const,
      }))}
      visibleCount={n}
      totalAdditions={2}
      totalDeletions={1}
    />
  ),
  "flow-graph": (n, items) => (
    <FlowGraph
      nodes={list(items, (i) => ({
        id: `n${i}`,
        label: `Node ${i}`,
        column: i,
        row: 0,
        state: "done" as const,
      }))}
      edges={[]}
      visibleCount={n}
    />
  ),
  "geo-map": (_n, items) => (
    <GeoMap
      places={list(items, (i) => ({
        id: `p${i}`,
        lat: 1.29 + i / 1000,
        lng: 103.77 + i / 1000,
        label: `Place ${i}`,
      }))}
    />
  ),
  "image-gallery": (n, items) => (
    <ImageGallery
      images={list(items, (i) => ({
        id: `image-${i}`,
        src: `https://example.com/${i}.png`,
        alt: `Image ${i}`,
      }))}
      maxVisible={n}
    />
  ),
  "job-progress": (n, items) => (
    <JobProgress
      title="Indexing"
      stages={list(items, (i) => ({ name: `stage ${i}`, weight: 1 }))}
      stageIndex={n}
      stageProgress={n}
      eta="2m"
    />
  ),
  "link-preview": () => (
    <LinkPreview
      href="https://example.com/guide"
      title={"t".repeat(200)}
      description={"d".repeat(400)}
      siteName="Example"
    />
  ),
  "map-answer": (_n, items) => (
    <MapAnswer
      pins={list(items, (i) => ({
        id: `p${i}`,
        label: `Place ${i}`,
        detail: "1km",
        x: 20,
        y: 20,
      }))}
      activeId="p0"
    />
  ),
  "math-block": (n, items) => (
    <MathBlock
      steps={list(items, (i) => ({ expression: `${i}` }))}
      visibleSteps={n}
    />
  ),
  "mcp-server-panel": (_n, items) => (
    <McpServerPanel
      servers={list(items, (i) => ({
        id: `s${i}`,
        name: `Server ${i}`,
        transport: "stdio",
        status: "connected" as const,
        tools: ["read"],
      }))}
      onToggle={() => undefined}
    />
  ),
  "media-player": () => (
    <AudioPlayer
      src="https://example.com/briefing.mp3"
      title={"t".repeat(200)}
      durationMs={64_000}
    />
  ),
  "message-pair": (n, items) => (
    <MessagePair
      userMessage="hi"
      words={list(items, (i) => `w${i}`)}
      visibleWords={n}
      streaming
    />
  ),
  onboarding: (n, items) => (
    <Onboarding
      steps={list(items, (i) => ({
        title: `t${i}`,
        body: "b".repeat(300),
        example: "e",
      }))}
      index={n}
    />
  ),
  "option-list": (n, items) => (
    <OptionList
      aria-label="Pick"
      options={list(items, (i) => ({ id: `o${i}`, label: `Option ${i}` }))}
      selectionMode="multiple"
      defaultValue={["o0", "o1"]}
      minSelections={n}
      maxSelections={n}
      onConfirm={() => {}}
    />
  ),
  "prompt-library": (_n, items) => (
    <PromptLibrary
      prompts={list(items, (i) => ({
        id: `p${i}`,
        name: `Prompt ${i}`,
        body: "b".repeat(300),
        variables: ["x"],
      }))}
      query={"q".repeat(200)}
      selectedId="p0"
    />
  ),
  "question-flow": (n, items) => (
    <QuestionFlow
      aria-label="Questions"
      steps={[
        {
          id: "checks",
          question: "Which checks should run?",
          selectionMode: "multiple",
          minSelections: n,
          maxSelections: n,
          options: list(items, (i) => ({
            id: `check-${i}`,
            label: `Check ${i}`,
          })),
        },
      ]}
      onComplete={() => {}}
    />
  ),
  "quota-banner": (n) => (
    <QuotaBanner
      used={n}
      limit={100}
      unit="runs"
      resetsIn="2h"
      upgradeLabel="Upgrade"
    />
  ),
  "read-aloud": (n, items) => (
    <ReadAloud
      words={list(items, (i) => `w${i}`)}
      spokenIndex={n}
      playing
      rate={1}
      elapsed="0:01"
      duration="0:10"
    />
  ),
  "reasoning-effort": (n, items) => (
    <ReasoningEffort
      levels={list(items, (i) => ({
        key: `k${i}`,
        label: `L${i}`,
        budget: 1000,
      }))}
      selectedKey="k0"
      spent={n}
    />
  ),
  "reasoning-panel": (n, items) => (
    <ReasoningPanel
      steps={list(items, (i) => ({ title: `t${i}`, body: "b".repeat(300) }))}
      visibleSteps={n}
      streaming
      open
      onOpenChange={() => {}}
      restingLabel="Thought"
    />
  ),
  "retrieval-chunks": (n, items) => (
    <RetrievalChunks
      query="q"
      chunks={list(items, (i) => ({
        id: `c${i}`,
        source: `s${i}`,
        locator: "p1",
        score: 0.5,
        text: "t",
      }))}
      visibleCount={n}
      searching={false}
    />
  ),
  "score-breakdown": (n, items) => (
    <ScoreBreakdown
      verdict="Good"
      total={7}
      outOf={10}
      criteria={list(items, (i) => ({
        label: `c${i}`,
        score: 7,
        weight: 1,
        note: "n".repeat(300),
      }))}
      visibleCount={n}
    />
  ),
  "settings-panel": (n) => (
    <SettingsPanel
      model="a"
      models={["a", "b"]}
      systemPrompt=""
      temperature={n}
      toggles={[{ key: "k", label: "L", detail: "d", on: true }]}
    />
  ),
  "spec-sheet": (n, items) => (
    <SpecSheet
      title="Spec"
      rows={list(items, (i) => ({ label: `l${i}`, value: `v${i}` }))}
      visibleCount={n}
    />
  ),
  "streaming-text": (n, items) => (
    <StreamingText
      segments={list(items, (i) => ({ text: `w${i}` }))}
      count={n}
      streaming
    />
  ),
  "subagent-list": (n, items) => (
    <SubagentList
      agents={list(items, (i) => ({ name: `a${i}`, model: "m" }))}
      completedCount={n}
      progress={list(items, () => n)}
      showSummary={false}
      summaryAgent={{ name: "a", model: "m" }}
    />
  ),
  "terminal-block": (n, items) => (
    <TerminalBlock
      command="ls"
      lines={list(items, (i) => `line ${i}`)}
      visibleCount={n}
      done
    />
  ),
  "thread-list": (n, items) => (
    <ThreadList
      threads={list(items, (i) => ({
        id: `t${i}`,
        title: `t${i}`,
        time: "1m",
        unread: true,
      }))}
      activeIndex={n}
      onActiveIndexChange={() => undefined}
    />
  ),
  timeline: (n, items) => (
    <Timeline
      events={list(items, (i) => ({
        id: `e${i}`,
        when: "past" as const,
        time: "1m",
        title: "t".repeat(300),
      }))}
      visibleCount={n}
    />
  ),
  "todo-list": (n, items) => (
    <TodoList
      items={list(items, (i) => ({
        id: `t${i}`,
        text: `Todo ${i}`,
        status: i === 0 ? ("active" as const) : ("pending" as const),
      }))}
      maxVisible={n}
    />
  ),
  "tool-timeline": (n, items) => (
    <ToolTimeline
      steps={list(items, (i) => ({
        verb: `v${i}`,
        chip: `c${i}`,
        icon: TerminalIcon,
      }))}
      visibleSteps={n}
      streaming
      open
      onOpenChange={() => {}}
      restingLabel="Ran"
      activeLabel="Running"
      stats={[]}
    />
  ),
  "trace-waterfall": (n, items) => (
    <TraceWaterfall
      spans={list(items, (i) => ({
        id: `s${i}`,
        name: `n${i}`,
        depth: 0,
        startMs: 10,
        durationMs: 20,
        status: "completed" as const,
      }))}
      totalMs={100}
      visibleCount={n}
    />
  ),
  "voice-conversation": (n, items) => (
    <VoiceConversation
      mode="listening"
      amplitude={n}
      transcript={list(items, (i) => ({
        id: `t${i}`,
        role: "user" as const,
        text: "x".repeat(300),
      }))}
    />
  ),
  "web-search": (n, items) => (
    <WebSearch
      query="q"
      results={list(items, (i) => ({ title: `t${i}`, domain: `d${i}.com` }))}
      visibleResults={n}
      searching={false}
      cycle={n}
    />
  ),
};

/**
 * Elements whose hostile number is how far through a collection they are, and
 * nothing they print. For these an out-of-range number still names a position:
 * below the start is the start, past the end is the end. `Array#slice` gives
 * neither, so this is what separates a routed count from a raw one.
 *
 * A prop that identifies a selection rather than a position is excluded on
 * purpose. `thread-list`'s activeIndex, `document-reference`'s activePage, and
 * `read-aloud`'s spokenIndex all mean "nothing is selected yet" out of range,
 * and clamping them would silently select the first row instead.
 */
const COUNT_SHAPED = [
  "agent-plan",
  "chart",
  "computer-use",
  "cost-meter",
  "file-tree",
  "flow-graph",
  "image-gallery",
  "job-progress",
  "math-block",
  "message-pair",
  "onboarding",
  "option-list",
  "question-flow",
  "reasoning-panel",
  "retrieval-chunks",
  "score-breakdown",
  "settings-panel",
  "spec-sheet",
  "streaming-text",
  "terminal-block",
  "timeline",
  "todo-list",
  "tool-timeline",
  "trace-waterfall",
  "voice-conversation",
  "web-search",
];

/**
 * The name a screen reader would announce for a control. Text inside an
 * `aria-hidden` subtree does not contribute to it, so reading `textContent`
 * would report a name for a control that announces nothing, which is the same
 * false confidence this sweep exists to remove.
 */
const visibleText = (element: Element): string =>
  [...element.childNodes]
    .map((node) => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
      if (!(node instanceof Element)) return "";
      if (node.getAttribute("aria-hidden") === "true") return "";
      return visibleText(node);
    })
    .join("")
    .trim();

const accessibleName = (element: HTMLElement) => {
  const labelled = element.getAttribute("aria-labelledby");
  if (labelled) {
    return labelled
      .split(/\s+/)
      .map((id) => {
        const target = document.getElementById(id);
        return target ? visibleText(target) : "";
      })
      .join(" ")
      .trim();
  }
  return (
    element.getAttribute("aria-label")?.trim() ||
    visibleText(element) ||
    element.getAttribute("title")?.trim() ||
    ""
  );
};

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});

afterEach(cleanup);
afterAll(() => vi.dynamicImportSettled());

const dispatchSafariImeConfirm = (input: HTMLElement) => {
  input.dispatchEvent(
    new CompositionEvent("compositionstart", { bubbles: true }),
  );
  input.dispatchEvent(
    new InputEvent("input", {
      data: "日本語",
      inputType: "insertFromComposition",
      isComposing: true,
      bubbles: true,
    }),
  );
  input.dispatchEvent(
    new CompositionEvent("compositionend", {
      data: "日本語",
      bubbles: true,
    }),
  );
  const event = new KeyboardEvent("keydown", {
    key: "Enter",
    keyCode: 229,
    isComposing: false,
    bubbles: true,
    cancelable: true,
  });
  input.dispatchEvent(event);
  return event;
};

const dispatchPlainEnter = (input: HTMLElement) => {
  const event = new KeyboardEvent("keydown", {
    key: "Enter",
    keyCode: 13,
    isComposing: false,
    bubbles: true,
    cancelable: true,
  });
  input.dispatchEvent(event);
  return event;
};

describe("file download", () => {
  it("names the default download action with the filename", () => {
    const { getByRole } = render(
      <File
        type="file"
        status={{ type: "complete" }}
        data="https://example.com/report.pdf"
        mimeType="application/pdf"
        filename="report.pdf"
      />,
    );

    expect(
      getByRole("link", { name: "Download report.pdf" }).getAttribute(
        "aria-label",
      ),
    ).toBe("Download report.pdf");
  });

  it("falls back to a generic name without a filename", () => {
    const { getByRole } = render(
      <File
        type="file"
        status={{ type: "complete" }}
        data="https://example.com/file"
        mimeType="application/octet-stream"
      />,
    );

    expect(
      getByRole("link", { name: "Download file" }).getAttribute("aria-label"),
    ).toBe("Download file");
  });

  it("preserves custom children as the accessible name", () => {
    const { getByRole } = render(
      <File.Download
        data="https://example.com/report.pdf"
        mimeType="application/pdf"
        filename="report.pdf"
      >
        Download manually
      </File.Download>,
    );

    const link = getByRole("link", { name: "Download manually" });
    expect(link.getAttribute("aria-label")).toBeNull();
  });

  it("preserves a caller-provided aria-label", () => {
    const { getByRole } = render(
      <File.Download
        data="https://example.com/report.pdf"
        mimeType="application/pdf"
        filename="report.pdf"
        aria-label="Save report"
      />,
    );

    expect(
      getByRole("link", { name: "Save report" }).getAttribute("aria-label"),
    ).toBe("Save report");
  });
});

describe("todo-list", () => {
  it("renders a failed item with its reason and keeps it out of the numerator", () => {
    const { getByText } = render(
      <TodoList
        items={[
          { id: "done", text: "Done item", status: "done" },
          {
            id: "failed",
            text: "Failed item",
            status: "failed",
            reason: "Timed out",
          },
          { id: "active", text: "Active item", status: "active" },
        ]}
      />,
    );

    expect(getByText("1/3")).toBeTruthy();
    expect(getByText("Failed item")).toBeTruthy();
    expect(getByText("Timed out")).toBeTruthy();
  });

  it("keeps a fully settled list with a failure below its total", () => {
    const { getByText } = render(
      <TodoList
        items={[
          { id: "a", text: "First", status: "done" },
          { id: "b", text: "Second", status: "done" },
          { id: "c", text: "Third", status: "failed" },
        ]}
      />,
    );

    expect(getByText("2/3")).toBeTruthy();
  });

  it("announces every status as hidden text beside a decorative icon", () => {
    const { container } = render(
      <TodoList
        items={[
          { id: "pending", text: "Pending item", status: "pending" },
          { id: "active", text: "Active item", status: "active" },
          { id: "done", text: "Done item", status: "done" },
          { id: "failed", text: "Failed item", status: "failed" },
        ]}
      />,
    );

    expect(
      [...container.querySelectorAll("li .sr-only")].map((n) => n.textContent),
    ).toEqual(["pending", "active", "done", "failed"]);
    expect(container.querySelectorAll("li > [aria-hidden]")).toHaveLength(4);
  });

  it("does not render a failure reason when none is provided", () => {
    const { container } = render(
      <TodoList
        items={[{ id: "failed", text: "Failed item", status: "failed" }]}
      />,
    );

    expect(container.textContent).toContain("0/1");
    expect(container.querySelector("p")).toBeNull();
  });
});

// Read the server markup before the CSSOM drops invalid percentages.
it.each([
  ["agent-plan", 1.5, 25, 25],
  ["job-progress", 1.5, 50, 50],
  ["quota-banner", 1.5, 1.5, 1.5],
  ["read-aloud", 1.5, 37.5, 37.5],
  ["reasoning-effort", 1.5, 0.15, 0.2],
  ["subagent-list", 1.5, 1.5, 1.5],
  ["cost-meter", 1e9, 100, 100],
  ["context-breakdown", 1.5, 100, 100],
  ["retrieval-chunks", 1.5, 50, 50],
  ["score-breakdown", 1.5, 70, 70],
] as const)(
  "%s paints and announces the expected percentage",
  (name, n, width, announced) => {
    const markup = renderToStaticMarkup(CASES[name]!(n, 4));
    const widths = [...markup.matchAll(/style="[^"]*?\bwidth:([^;"]+)%/g)].map(
      ([, value]) => value,
    );
    const values = [...markup.matchAll(/aria-valuenow="([^"]*)"/g)].map(
      ([, value]) => value,
    );
    expect(widths.length).toBeGreaterThan(0);
    expect(new Set(widths)).toEqual(new Set([String(width)]));
    expect(values).toEqual(widths.map(() => String(announced)));
  },
);

it.each(["agent-plan", "job-progress", "read-aloud", "reasoning-effort"])(
  "%s reports zero progress for an empty collection",
  (name) => {
    const markup = renderToStaticMarkup(CASES[name]!(2, 0));
    expect(markup).toContain('aria-valuenow="0"');
    expect(markup).toContain("width:0%");
  },
);

it.each(["quota-banner", "read-aloud", "reasoning-effort", "subagent-list"])(
  "%s bounds progress at both ends",
  (name) => {
    for (const [n, expected] of [
      [-3, 0],
      [Number.NaN, 0],
      [1e9, 100],
    ] as const) {
      const markup = renderToStaticMarkup(CASES[name]!(n, 4));
      expect(markup).toContain(`width:${expected}%`);
      expect(markup).toContain(`aria-valuenow="${expected}"`);
    }
  },
);

it("distinguishes added and removed lines in the diff gutter", () => {
  const { container } = render(
    <CodeDiff
      filename="a.ts"
      additions={1}
      deletions={1}
      cycle={0}
      lines={[
        { kind: "removed", text: "before" },
        { kind: "added", text: "after" },
      ]}
    />,
  );
  expect(container.textContent).toContain("−before+after");
});

it.each([
  [-3, "10%"],
  [1.5, "10.0%"],
  [1e9, "10.00000000000000000000%"],
  [Number.NaN, "10%"],
] as const)(
  "formats percentages in both table and list views for decimals=%s",
  (n, expected) => {
    const { getByText } = render(CASES["data-table"]!(n, 2));
    expect(getByText(expected, { selector: "td" })).toBeTruthy();
    expect(getByText(expected, { selector: "dd" })).toBeTruthy();
  },
);

describe.each(COUNT_SHAPED)("%s", (name) => {
  const make = CASES[name]!;
  it("reads an out-of-range count as its nearest end", () => {
    const items = 4;
    const start = renderToStaticMarkup(make(0, items));
    const end = renderToStaticMarkup(make(items, items));
    expect(end).not.toBe(start);

    expect(
      renderToStaticMarkup(make(-3, items)),
      "a negative count dropped rows from the end instead of showing none",
    ).toBe(start);
    expect(
      renderToStaticMarkup(make(1e9, items)),
      "a count past the end did not show every row",
    ).toBe(end);
    expect(
      renderToStaticMarkup(make(Number.NaN, items)),
      "NaN did not read as the start",
    ).toBe(start);
  });
});

it.each([
  "command-palette",
  "data-table",
  "document-reference",
  "feedback-dialog",
  "geo-map",
  "image-gallery",
  "link-preview",
  "mcp-server-panel",
  "media-player",
  "onboarding",
  "option-list",
  "prompt-library",
  "question-flow",
  "quota-banner",
  "read-aloud",
  "reasoning-panel",
  "settings-panel",
  "terminal-block",
  "thread-list",
  "todo-list",
  "tool-timeline",
  "voice-conversation",
])("%s gives every control an accessible name", (name) => {
  const { container } = render(CASES[name]!(2, 3));
  const controls = container.querySelectorAll<HTMLElement>(
    'button, [role="button"], [role="option"], a[href], input, textarea',
  );

  expect(controls.length).toBeGreaterThan(0);
  for (const control of controls) {
    expect(
      accessibleName(control),
      `${name} has a control with no accessible name: ${control.outerHTML.slice(0, 120)}`,
    ).not.toBe("");
  }
});

describe("count labels", () => {
  it.each([
    [
      1,
      "1 file changed",
      "1 tool",
      "09:41 · 1 file",
      "1 page · 0 cited",
      "1 passage above threshold",
      "0/0 sections · 1 source read",
    ],
    [
      2,
      "2 files changed",
      "2 tools",
      "09:41 · 2 files",
      "2 pages · 0 cited",
      "2 passages above threshold",
      "0/0 sections · 2 sources read",
    ],
  ])("agree with a count of %i", (n, ...labels) => {
    render(
      <>
        {CASES["file-tree"]!(n, n)}
        <McpServerPanel
          servers={[
            {
              id: "s",
              name: "s",
              transport: "stdio",
              status: "connected",
              tools: list(n, (i) => `t${i}`),
            },
          ]}
        />
        <CheckpointHistory
          checkpoints={[{ id: "c", label: "c", at: "09:41", files: n }]}
          currentId="c"
        />
        <DocumentReference
          title="doc.pdf"
          pages={n}
          anchors={[]}
          activePage={1}
        />
        {CASES["geo-map"]!(n, n)}
        {CASES["retrieval-chunks"]!(n, n)}
        <ResearchReport title="r" sections={[]} sourcesRead={n} />
      </>,
    );

    for (const label of labels) {
      expect(screen.getByText(label)).toBeDefined();
    }
    expect(
      screen.getByRole("region", {
        name: n === 1 ? "Map of 1 place" : "Map of 2 places",
      }),
    ).toBeDefined();
  });
});

describe("shimmer labels", () => {
  const cases: Record<string, ReactElement> = {
    "tool-timeline": CASES["tool-timeline"]!(2, 3),
    "reasoning-panel": CASES["reasoning-panel"]!(2, 3),
    "retrieval-chunks": (
      <RetrievalChunks query="q" chunks={[]} visibleCount={0} searching />
    ),
    "web-search": (
      <WebSearch
        query="q"
        results={[]}
        visibleResults={0}
        searching
        cycle={0}
      />
    ),
    "tool-call": (
      <ToolCall
        label="Completed"
        activeLabel="Running"
        query="q"
        request="request"
        result="result"
        running
        open={false}
        onOpenChange={() => {}}
      />
    ),
    "generation-loader": <GenerationLoader label="Loading" tick={0} />,
    "thinking-indicator": <ThinkingIndicator label="Thinking" />,
  };

  it.each(Object.entries(cases))(
    "%s keeps shimmer text outside aria-hidden subtrees",
    (_name, element) => {
      const { container } = render(element);
      const shimmerLabels = container.querySelectorAll(".shimmer");

      expect(shimmerLabels.length).toBeGreaterThan(0);
      for (const shimmerLabel of shimmerLabels) {
        expect(shimmerLabel.closest('[aria-hidden="true"]')).toBeNull();
      }
    },
  );

  it("keeps the inactive SwapLabel layer out of copied selection", () => {
    const { container } = render(
      <ToolTimeline
        steps={[{ verb: "Read", chip: "file.ts", icon: TerminalIcon }]}
        visibleSteps={1}
        streaming={false}
        open={false}
        onOpenChange={() => {}}
        restingLabel="Completed"
        activeLabel="Running"
        stats={[]}
      />,
    );
    const inactiveLayer = container.querySelector<HTMLElement>(
      '[aria-hidden="true"][class*="col-start-1"]',
    );

    expect(inactiveLayer).not.toBeNull();
    expect(inactiveLayer?.getAttribute("class")).toContain("select-none");
    expect(container.querySelector("[aria-hidden] .shimmer")).toBeNull();
  });

  it("renders a streaming shimmer label's text exactly once", () => {
    const { getAllByText } = render(
      <ToolTimeline
        steps={[{ verb: "Read", chip: "file.ts", icon: TerminalIcon }]}
        visibleSteps={1}
        streaming
        open
        onOpenChange={() => {}}
        restingLabel="Completed"
        activeLabel="Running"
        stats={[]}
      />,
    );

    expect(getAllByText("Running")).toHaveLength(1);
    expect(getAllByText("Read")).toHaveLength(1);
  });
});

/**
 * State a sweep cannot see. A control whose accessible name is merely non-empty
 * still passes the sweep above while the part carried by colour, position, or
 * size goes unannounced, so each of those is pinned to the element that owns it.
 */
describe("state that is carried by more than colour", () => {
  it("names an mcp server's status in its collapsed row", () => {
    const { container } = render(
      CASES["mcp-server-panel"]!(0, 1) as ReactElement,
    );
    const row = container.querySelector<HTMLElement>("button")!;

    expect(accessibleName(row)).toContain("connected");
  });

  it.each(["working", "waiting", "done"] as AgentState[])(
    "names an agent's %s state and leaves nothing inert behind",
    (state) => {
      const { container } = render(
        <AgentStatus state={state} label="Refactoring composer" />,
      );
      const root = container.querySelector<HTMLElement>(
        '[data-slot="agent-status"]',
      )!;

      expect(root.querySelector("button")).toBeNull();
      expect(visibleText(root)).toContain(state);
      expect(
        root.lastElementChild!.getAttribute("aria-hidden"),
        "the trailing icon is still announced as a control",
      ).toBe("true");
    },
  );

  it("separates working from waiting by shape and motion, not colour", () => {
    const dot = (state: AgentState) =>
      render(
        <AgentStatus state={state} label="Refactoring composer" />,
      ).container.querySelector<HTMLElement>('[data-slot="agent-status"]')!
        .firstElementChild!.className;

    expect(dot("working")).toContain("animate-pulse");
    expect(dot("waiting")).not.toContain("animate-pulse");
    expect(
      dot("waiting"),
      "reduced motion leaves colour as the only channel",
    ).toContain("border");
    expect(dot("working")).not.toContain("border");
  });

  it("keeps the trailing icon from reading as pressable", () => {
    const { container } = render(
      <AgentStatus state="working" label="Refactoring composer" />,
    );
    const icon = container.querySelector<HTMLElement>(
      '[data-slot="agent-status"]',
    )!.lastElementChild!;

    expect(icon.className).not.toMatch(/hover:|active:|focus-visible:/);
  });

  it("values each subagent bar and leaves the summary indeterminate", () => {
    const { container } = render(
      <SubagentList
        agents={[
          { name: "Explore the runtime", model: "haiku" },
          { name: "Fix composer types", model: "sonnet" },
          { name: "Write regression tests", model: "sonnet" },
        ]}
        completedCount={1}
        progress={[-1, 37.5, 101]}
        showSummary
        summaryAgent={{ name: "Summarize findings", model: "haiku" }}
      />,
    );
    const progressbars = [
      ...container.querySelectorAll<HTMLElement>('[role="progressbar"]'),
    ];

    expect(
      progressbars.map((bar) => bar.getAttribute("aria-valuenow")),
      "the summary card has no progress input, so it reports no value",
    ).toEqual(["0", "37.5", "100", null]);
    expect(progressbars.map(accessibleName)).toEqual([
      "Explore the runtime progress",
      "Fix composer types progress",
      "Write regression tests progress",
      "Summarize findings progress",
    ]);
    for (const progressbar of progressbars) {
      expect(progressbar.getAttribute("aria-valuemin")).toBe("0");
      expect(progressbar.getAttribute("aria-valuemax")).toBe("100");
    }

    const summary = progressbars.at(-1)!;

    expect(summary.querySelector("[style]")).toBeNull();
    expect(
      summary.firstElementChild!.className.split(" "),
      "shimmer-bg only recolors the sweep the shimmer utility paints, so on its own it renders a transparent, unanimated bar",
    ).toEqual(
      expect.arrayContaining([
        "shimmer",
        "shimmer-bg",
        "motion-reduce:animate-none",
      ]),
    );
  });

  it("exposes completion progress for jobs and read-aloud playback", () => {
    const job = render(
      <JobProgress
        title="Indexing"
        stages={[
          { name: "Scan", weight: 1 },
          { name: "Build", weight: 1 },
        ]}
        stageIndex={0}
        stageProgress={0.5}
        eta="2m"
      />,
    ).container.querySelector<HTMLElement>('[role="progressbar"]')!;
    const playback = render(
      <ReadAloud
        words={["one", "two", "three", "four"]}
        spokenIndex={2}
        playing
        rate={1}
        elapsed="0:02"
        duration="0:04"
      />,
    ).container.querySelector<HTMLElement>('[role="progressbar"]')!;

    expect(accessibleName(job)).toBe("Indexing progress");
    expect(job.getAttribute("aria-valuenow")).toBe("25");
    expect(accessibleName(playback)).toBe("Read aloud progress");
    expect(playback.getAttribute("aria-valuenow")).toBe("50");
    expect(playback.getAttribute("aria-valuetext")).toBe("0:02 of 0:04");
  });

  it("exposes scalar values for cost, context, quota, score, and retrieval bars", () => {
    const cost = render(
      <CostMeter
        runCost="$0.10"
        sessionCost="$1.00"
        lines={[
          {
            model: "alpha",
            inputTokens: 10,
            outputTokens: 10,
            cost: "$0.04",
            share: 0.25,
          },
          {
            model: "beta",
            inputTokens: 10,
            outputTokens: 10,
            cost: "$0.06",
            share: 0.75,
          },
        ]}
      />,
    ).container.querySelectorAll<HTMLElement>('[role="meter"]');
    const context = render(
      <ContextBreakdown
        segments={[
          { label: "system", tokens: 25, tint: "bg-blue-500" },
          { label: "messages", tokens: 50, tint: "bg-emerald-500" },
        ]}
        limit={100}
      />,
    ).container.querySelectorAll<HTMLElement>('[role="meter"]');
    const quota = render(
      <QuotaBanner
        used={25}
        limit={100}
        unit="runs"
        resetsIn="2h"
        upgradeLabel="Upgrade"
      />,
    ).container.querySelector<HTMLElement>('[role="meter"]')!;
    const score = render(
      <ScoreBreakdown
        verdict="Good"
        total={7}
        outOf={10}
        criteria={[
          { label: "accuracy", score: 7, weight: 1 },
          { label: "style", score: 3, weight: 1 },
        ]}
        visibleCount={2}
      />,
    ).container.querySelectorAll<HTMLElement>('[role="meter"]');
    const retrieval = render(
      <RetrievalChunks
        query="q"
        chunks={[
          { id: "a", source: "docs", locator: "p1", score: 0.8, text: "a" },
          { id: "b", source: "wiki", locator: "p2", score: 0.25, text: "b" },
        ]}
        visibleCount={2}
        searching={false}
      />,
    ).container.querySelectorAll<HTMLElement>('[role="meter"]');

    expect(
      [...cost].map((meter) => meter.getAttribute("aria-valuenow")),
    ).toEqual(["25", "75"]);
    expect(
      [...context].map((meter) => meter.getAttribute("aria-valuenow")),
    ).toEqual(["25", "50"]);
    expect(quota.getAttribute("aria-label")).toBe("runs used");
    expect(quota.getAttribute("aria-valuenow")).toBe("25");
    expect(
      [...score].map((meter) => meter.getAttribute("aria-valuenow")),
    ).toEqual(["70", "30"]);
    expect(
      [...retrieval].map((meter) => meter.getAttribute("aria-valuenow")),
    ).toEqual(["80", "25"]);

    expect(
      [...context].map((meter) => meter.getAttribute("aria-valuetext")),
      "the percentage is the painted share; the tokens are what the card prints",
    ).toEqual(["25 of 100", "50 of 100"]);
    expect(quota.getAttribute("aria-valuetext")).toBe("25 of 100 runs used");
    expect(
      [...score].map((meter) => meter.getAttribute("aria-valuetext")),
    ).toEqual(["7.0 of 10", "3.0 of 10"]);
    expect(
      [...retrieval].map((meter) => meter.getAttribute("aria-valuetext")),
    ).toEqual(["0.80 of 1.00", "0.25 of 1.00"]);

    for (const meter of [...cost, ...context, quota, ...score, ...retrieval]) {
      expect(meter.getAttribute("aria-valuemin")).toBe("0");
      expect(meter.getAttribute("aria-valuemax")).toBe("100");
      expect(accessibleName(meter)).not.toBe("");
    }
  });

  it("reads a spent thinking budget as progress, in the units it prints", () => {
    const reasoning = render(
      <ReasoningEffort
        levels={[{ key: "high", label: "High", budget: 1000 }]}
        selectedKey="high"
        spent={250}
      />,
    ).container.querySelector<HTMLElement>('[role="progressbar"]')!;

    expect(accessibleName(reasoning)).toBe("Thinking budget used");
    expect(reasoning.getAttribute("aria-valuenow")).toBe("25");
    expect(reasoning.getAttribute("aria-valuetext")).toBe("250 of 1,000");
  });

  it.each([
    "job-progress",
    "quota-banner",
    "read-aloud",
    "reasoning-effort",
    "retrieval-chunks",
    "score-breakdown",
    "subagent-list",
  ])("%s carries its value on the track, not on the fill", (name) => {
    const { container } = render(CASES[name]!(2, 3));
    const bars = [
      ...container.querySelectorAll<HTMLElement>(
        '[role="progressbar"], [role="meter"]',
      ),
    ];

    expect(bars.length).toBeGreaterThan(0);
    for (const bar of bars) {
      expect(
        bar.style.width,
        `${name} valued the fill, which collapses to nothing at zero, instead of the track it sits in`,
      ).toBe("");
    }
  });

  it("leaves a slice that paints nothing out of the accessibility tree", () => {
    const context = render(
      <ContextBreakdown
        segments={[
          { label: "system", tokens: 0, tint: "bg-blue-500" },
          { label: "messages", tokens: 50, tint: "bg-emerald-500" },
        ]}
        limit={100}
      />,
    ).container;
    const cost = render(
      <CostMeter
        runCost="$0.10"
        sessionCost="$1.00"
        lines={[
          {
            model: "alpha",
            inputTokens: 0,
            outputTokens: 0,
            cost: "$0.00",
            share: 0,
          },
          {
            model: "beta",
            inputTokens: 10,
            outputTokens: 10,
            cost: "$0.10",
            share: 1,
          },
        ]}
      />,
    ).container;

    expect(
      [...context.querySelectorAll<HTMLElement>('[role="meter"]')].map(
        accessibleName,
      ),
    ).toEqual(["messages context usage"]);
    expect(
      [...cost.querySelectorAll<HTMLElement>('[role="meter"]')].map(
        accessibleName,
      ),
    ).toEqual(["beta cost share"]);
  });

  it("describes each trace interval instead of exposing it as progress", () => {
    const trace = render(
      <TraceWaterfall
        spans={[
          {
            id: "run",
            name: "run",
            depth: 0,
            startMs: 10,
            durationMs: 20,
            status: "completed",
          },
          {
            id: "search",
            name: "search",
            depth: 1,
            startMs: 40,
            durationMs: 5,
            status: "running",
          },
        ]}
        totalMs={100}
        visibleCount={2}
      />,
    ).container;

    const bars = [...trace.querySelectorAll<HTMLElement>('[role="img"]')];

    expect(trace.querySelectorAll('[role="progressbar"]').length).toBe(0);
    expect(bars.map((bar) => bar.getAttribute("aria-label"))).toEqual([
      "completed, starts at 10ms, runs 20ms",
      "running, starts at 40ms, runs 5ms",
    ]);
    expect(
      bars.map((bar) => bar.textContent),
      "the label describes the bar, whose own children carry no text",
    ).toEqual(["", ""]);
    expect(
      [...trace.querySelectorAll<HTMLElement>("span")]
        .filter((span) => span.textContent === "search")
        .map((span) => span.closest('[role="img"]')),
      "a row's name stays readable text rather than becoming presentational",
    ).toEqual([null]);
  });

  it("leaves a slice too small to paint out of the accessibility tree", () => {
    const context = render(
      <ContextBreakdown
        segments={[
          { label: "system", tokens: 1, tint: "bg-blue-500" },
          { label: "messages", tokens: 40000, tint: "bg-emerald-500" },
        ]}
        limit={100000}
      />,
    ).container;

    expect(
      [...context.querySelectorAll<HTMLElement>('[role="meter"]')].map(
        accessibleName,
      ),
      "a 0.001% slice paints nothing, so announcing it as a 0 meter is noise",
    ).toEqual(["messages context usage"]);
  });

  it("marks the current map pin and gives it a 24px target", () => {
    const { container } = render(CASES["map-answer"]!(0, 2) as ReactElement);
    const pins = [...container.querySelectorAll<HTMLElement>("[aria-label]")];

    expect(pins.map((pin) => pin.getAttribute("aria-current"))).toEqual([
      "true",
      null,
    ]);
    for (const pin of pins) {
      expect(pin.className, "a pin target below 24px").toContain("size-6");
    }
  });

  it("marks the current thread and names an unread one", () => {
    const { container } = render(CASES["thread-list"]!(1, 3) as ReactElement);
    const rows = [...container.querySelectorAll<HTMLElement>("button")];

    expect(rows[1]?.getAttribute("aria-current")).toBe("true");
    expect(rows[0]?.getAttribute("aria-current")).toBeNull();
    expect(accessibleName(rows[0]!)).toContain("unread");
  });

  it("marks the current document anchor", () => {
    const { container } = render(
      CASES["document-reference"]!(1, 3) as ReactElement,
    );
    const anchors = [...container.querySelectorAll<HTMLElement>("button")];

    expect(anchors.map((a) => a.getAttribute("aria-current"))).toEqual([
      null,
      "true",
      null,
    ]);
  });

  it("keeps the pressed state on static feedback reasons", () => {
    const { container } = render(
      <FeedbackDialog
        reasons={["Wrong answer", "Too slow"]}
        selected={["Wrong answer"]}
        note=""
        sent={false}
      />,
    );

    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector('[aria-pressed="true"]')?.textContent).toBe(
      "Wrong answer",
    );
    expect(
      container
        .querySelector('[aria-pressed="true"]')
        ?.getAttribute("aria-disabled"),
    ).toBe("true");
  });

  it("keeps a send-only mobile composer control mounted while running", () => {
    const props = {
      value: "Draft",
      keyboardOpen: false,
      actions: [],
      onSend: () => undefined,
    };
    const { container, rerender } = render(
      <MobileComposer {...props} running={false} />,
    );
    const send = container.querySelector<HTMLButtonElement>(
      '[aria-label="Send"]',
    );

    rerender(<MobileComposer {...props} running />);
    const stop = container.querySelector<HTMLButtonElement>(
      '[aria-label="Stop"]',
    );

    expect(
      container.querySelectorAll('[aria-label="Send"], [aria-label="Stop"]'),
    ).toHaveLength(1);
    expect(stop).toBe(send);
    expect(stop?.disabled).toBe(true);
  });

  it("labels a pending grant without an action handler", () => {
    const { container } = render(
      <PermissionGrant
        capability="Filesystem access"
        requester="filesystem-mcp"
        reach={["Read files"]}
        scope="pending"
      />,
    );
    const pending = [...container.querySelectorAll<HTMLElement>("span")].find(
      (element) => element.textContent === "pending",
    );

    expect(container.querySelector("button")).toBeNull();
    expect(pending?.className).toContain("rounded-full");
  });

  it("labels a pending hunk without decision handlers", () => {
    const { container } = render(
      <ReviewableDiff
        filename="composer.tsx"
        hunks={[
          {
            id: "hunk",
            range: "@@ -1 +1 @@",
            decision: "pending",
            lines: [{ kind: "added", text: "const draft = useDraft();" }],
          },
        ]}
      />,
    );

    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toContain("pending");
  });

  it("marks the selected static model current", () => {
    const { container } = render(
      <ModelPicker
        models={[
          {
            id: "small",
            name: "Small",
            family: "A",
            context: "32k",
            price: "$0.10",
            capabilities: [],
          },
          {
            id: "large",
            name: "Large",
            family: "A",
            context: "128k",
            price: "$0.50",
            capabilities: [],
          },
        ]}
        selectedId="large"
      />,
    );

    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector('[aria-current="true"]')?.textContent).toBe(
      "Large128k$0.50",
    );
  });

  it("marks the selected static effort level current", () => {
    const { container } = render(
      <ReasoningEffort
        levels={[
          { key: "low", label: "Low", budget: 1_000 },
          { key: "high", label: "High", budget: 2_000 },
        ]}
        selectedKey="high"
        spent={250}
      />,
    );

    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector('[aria-current="true"]')?.textContent).toBe(
      "High",
    );
  });

  it("marks the selected static setting model current and exposes its switch", () => {
    const { container } = render(
      <SettingsPanel
        model="large"
        models={["small", "large"]}
        systemPrompt=""
        temperature={1}
        toggles={[
          { key: "web", label: "Web search", detail: "Use web", on: true },
        ]}
      />,
    );
    const toggle = container.querySelector<HTMLElement>('[role="switch"]')!;

    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector('[aria-current="true"]')?.textContent).toBe(
      "large",
    );
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(toggle.getAttribute("aria-disabled")).toBe("true");
  });

  it("says how many messages are unread in the closed launcher toggle's name", () => {
    const props = { greeting: "Hello", prompts: [], onToggle: () => {} };
    const { container, rerender } = render(
      <LauncherBubble {...props} open={false} unread={3} />,
    );
    const toggle = () => container.querySelector("button[aria-expanded]");

    expect(toggle()?.getAttribute("aria-label")).toBe(
      "Open the assistant, 3 unread",
    );

    rerender(<LauncherBubble {...props} open={false} unread={0} />);
    expect(toggle()?.getAttribute("aria-label")).toBe("Open the assistant");

    rerender(<LauncherBubble {...props} open unread={3} />);
    expect(toggle()?.getAttribute("aria-label")).toBe("Close the assistant");
  });

  it("labels the unread count on a static closed launcher", () => {
    const { container } = render(
      <LauncherBubble open={false} unread={3} greeting="Hello" prompts={[]} />,
    );

    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toContain("3 unread");
  });

  it("keeps feedback's live region mounted before it has anything to say", () => {
    const props = {
      reasons: ["Wrong"],
      selected: [],
      note: "",
      onToggleReason: () => {},
    };
    const { container, rerender } = render(
      <FeedbackDialog {...props} sent={false} />,
    );
    const before = container.querySelector('[role="status"]');

    expect(before, "no region to announce into").not.toBeNull();
    expect(before!.textContent?.trim()).toBe("");

    rerender(<FeedbackDialog {...props} sent />);
    const after = container.querySelector('[role="status"]');

    expect(after, "the region was replaced rather than updated").toBe(before);
    expect(after!.textContent).toContain("Thanks");
  });

  it("marks only one document anchor current when a page repeats", () => {
    const { container } = render(
      <DocumentReference
        title="Spec"
        pages={4}
        anchors={[
          { page: 2, quote: "first" },
          { page: 2, quote: "second" },
        ]}
        activePage={2}
      />,
    );

    expect(container.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
  });

  it("closes the palette's combobox and frees its message when nothing matches", () => {
    const { container } = render(
      <CommandPalette
        commands={[{ id: "a", label: "New thread", group: "Thread", keys: [] }]}
        query="zzz"
        activeId="a"
      />,
    );
    const listbox = container.querySelector('[role="listbox"]')!;

    expect(
      container
        .querySelector('[role="combobox"]')!
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(
      listbox.textContent,
      "a listbox owns only options, so a bare message inside it is suppressed",
    ).not.toContain("No command matches");
    expect(container.textContent).toContain("No command matches");
  });

  // A matching query, unlike the sweep's fixture, so there are options to point at.
  it.each([
    [
      "command-palette",
      <CommandPalette
        key="command-palette"
        commands={[
          { id: "a", label: "New thread", group: "Thread", keys: ["⌘N"] },
          { id: "b", label: "Stop the run", group: "Thread", keys: ["⌘."] },
        ]}
        query=""
        activeId="b"
      />,
    ],
    [
      "prompt-library",
      <PromptLibrary
        key="prompt-library"
        prompts={[
          { id: "a", name: "Summarize", body: "…", variables: [] },
          { id: "b", name: "Translate", body: "…", variables: [] },
        ]}
        query=""
        selectedId="b"
      />,
    ],
  ] as [string, ReactElement][])(
    "points %s's combobox at the highlighted option",
    (_name, element) => {
      const { container } = render(element);
      const input = container.querySelector<HTMLElement>('[role="combobox"]')!;
      const active = container.querySelector<HTMLElement>(
        '[role="option"][aria-selected="true"]',
      )!;

      expect(active.id).not.toBe("");
      expect(input.getAttribute("aria-activedescendant")).toBe(active.id);
      expect(
        container.querySelector('[role="listbox"]')!.id,
        "the listbox the combobox names",
      ).toBe(input.getAttribute("aria-controls"));
    },
  );

  it("does not submit the conversion-confirming Enter in ComposerInput", () => {
    const onSubmit = vi.fn();
    const { getByRole } = render(
      <ComposerInput aria-label="Message" onSubmit={onSubmit} />,
    );
    const input = getByRole("textbox", { name: "Message" });

    expect(dispatchSafariImeConfirm(input).defaultPrevented).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();

    dispatchPlainEnter(input);
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("does not send the conversion-confirming Enter in MobileComposer", () => {
    const onSend = vi.fn();
    const { getByRole } = render(
      <MobileComposer
        value="Draft"
        keyboardOpen
        running={false}
        actions={[]}
        onSend={onSend}
      />,
    );
    const input = getByRole("textbox", { name: "Message" });

    expect(dispatchSafariImeConfirm(input).defaultPrevented).toBe(false);
    expect(onSend).not.toHaveBeenCalled();

    expect(dispatchPlainEnter(input).defaultPrevented).toBe(true);
    expect(onSend).toHaveBeenCalledOnce();
  });

  it("does not send a whitespace-only message from MobileComposer", () => {
    const onSend = vi.fn();
    const props = {
      keyboardOpen: true,
      running: false,
      actions: [],
      onSend,
    };
    const { container, getByRole, rerender } = render(
      <MobileComposer {...props} value={" \u3000"} />,
    );
    const input = getByRole("textbox", { name: "Message" });
    const send = getByRole("button", { name: "Send" }) as HTMLButtonElement;

    expect(send.disabled).toBe(true);
    expect(container.querySelector(".lucide-mic")).not.toBeNull();
    send.click();
    dispatchPlainEnter(input);
    expect(onSend).not.toHaveBeenCalled();

    rerender(<MobileComposer {...props} value=" Draft " />);
    expect(send.disabled).toBe(false);
    expect(container.querySelector(".lucide-mic")).toBeNull();
    dispatchPlainEnter(input);
    expect(onSend).toHaveBeenCalledOnce();
  });

  it("does not run a command on the conversion-confirming Enter", () => {
    const onRun = vi.fn();
    const { getByRole } = render(
      <CommandPalette
        commands={[
          { id: "new", label: "New thread", group: "Thread", keys: [] },
        ]}
        query=""
        activeId="new"
        onRun={onRun}
      />,
    );
    const input = getByRole("combobox", { name: "Type a command" });

    expect(dispatchSafariImeConfirm(input).defaultPrevented).toBe(false);
    expect(onRun).not.toHaveBeenCalled();

    expect(dispatchPlainEnter(input).defaultPrevented).toBe(true);
    expect(onRun).toHaveBeenCalledOnce();
  });

  it("does not insert a prompt on the conversion-confirming Enter", () => {
    const onInsert = vi.fn();
    const { getByRole } = render(
      <PromptLibrary
        prompts={[{ id: "summary", name: "Summary", body: "", variables: [] }]}
        query=""
        selectedId="summary"
        onInsert={onInsert}
      />,
    );
    const input = getByRole("combobox", { name: "Search saved prompts" });

    expect(dispatchSafariImeConfirm(input).defaultPrevented).toBe(false);
    expect(onInsert).not.toHaveBeenCalled();

    expect(dispatchPlainEnter(input).defaultPrevented).toBe(true);
    expect(onInsert).toHaveBeenCalledOnce();
  });
});

describe("text with no space to break at", () => {
  const url = `https://example.com/${"path".repeat(40)}`;

  it.each<[string, string, () => ReactElement]>([
    [
      "ApprovalCard",
      "break-words",
      () => (
        <ApprovalCard
          state="request"
          title="Run command"
          subtitle="Shell"
          command={url}
        />
      ),
    ],
    [
      "ApprovalCard title",
      "break-words",
      () => <ApprovalCard state="request" title={url} subtitle="Shell" />,
    ],
    [
      "EditMessage",
      "break-words",
      () => <EditMessage value={url} discardedReplies={0} editing={false} />,
    ],
    [
      "ReadAloud",
      "break-words",
      () => (
        <ReadAloud
          words={[url]}
          spokenIndex={0}
          playing={false}
          rate={1}
          elapsed="0:00"
          duration="0:01"
        />
      ),
    ],
    [
      "WebSearch",
      "wrap-anywhere",
      () => (
        <WebSearch
          query={url}
          results={[]}
          visibleResults={0}
          searching={false}
          cycle={0}
        />
      ),
    ],
    [
      "MessagePair",
      "break-words",
      () => (
        <MessagePair
          userMessage={url}
          words={[]}
          visibleWords={0}
          streaming={false}
        />
      ),
    ],
    [
      "MessagePair reply",
      "break-words",
      () => (
        <MessagePair
          userMessage="Hi"
          words={[url]}
          visibleWords={1}
          streaming={false}
        />
      ),
    ],
    [
      "StreamingText",
      "wrap-anywhere",
      () => (
        <StreamingText segments={[{ text: url }]} count={1} streaming={false} />
      ),
    ],
    [
      "SharedConversation",
      "break-words",
      () => (
        <SharedConversation
          title="Thread"
          sharedBy="Mara"
          sharedAt="today"
          turns={[{ id: "1", role: "user", text: url }]}
        />
      ),
    ],
    [
      "ChatPanelUserMessage",
      "max-w-full.break-words",
      () => <ChatPanelUserMessage>{url}</ChatPanelUserMessage>,
    ],
    [
      "ChatPanelAssistantMessage",
      "break-words",
      () => <ChatPanelAssistantMessage>{url}</ChatPanelAssistantMessage>,
    ],
  ])("wraps inside %s", (_name, wrapping, element) => {
    render(element());
    expect(
      screen.getByText(url, { exact: false }).closest(`.${wrapping}`),
    ).not.toBeNull();
  });

  it("caps the MessagePair reply at the width of the thread", () => {
    render(
      <MessagePair
        userMessage="Hi"
        words={[url]}
        visibleWords={1}
        streaming={false}
      />,
    );
    expect(screen.getByText(url).closest(".max-w-full")).not.toBeNull();
  });
});
