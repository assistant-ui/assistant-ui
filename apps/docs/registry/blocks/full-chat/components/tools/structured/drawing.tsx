"use client";

import type { ToolCallMessagePartProps } from "@assistant-ui/react";
import { useState, type ReactNode } from "react";
import { Diagram } from "@/components/assistant-ui/elements/diagram";
import { FlowGraph } from "@/components/assistant-ui/elements/flow-graph";
import {
  Frac,
  MathBlock,
  Sub,
  Sup,
} from "@/components/assistant-ui/elements/math-block";
import type {
  DiagramInput,
  FlowInput,
  MathInput,
} from "../../../lib/tools/structured";
import { list, num, Pending, str, useReveal, type Streaming } from "./shared";

type Props<T> = ToolCallMessagePartProps<Streaming<T>, unknown>;

const SYMBOLS: Record<string, string> = {
  "\\pm": "±",
  "\\sqrt": "√",
  "\\cdot": "·",
  "\\times": "×",
  "\\div": "÷",
  "\\le": "≤",
  "\\ge": "≥",
  "\\pi": "π",
};

/** The text inside the braces at `open`, and the index after the closing one. */
function group(text: string, open: number): [string, number] {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0)
      return [text.slice(open + 1, i), i + 1];
  }
  return [text.slice(open + 1), text.length];
}

function parse(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let plain = "";
  let i = 0;
  const flush = () => {
    if (plain) out.push(plain);
    plain = "";
  };
  while (i < text.length) {
    if (text.startsWith("\\frac{", i)) {
      const [over, next] = group(text, i + 5);
      const [under, end] = text[next] === "{" ? group(text, next) : ["", next];
      flush();
      out.push(
        <Frac key={out.length} over={parse(over)} under={parse(under)} />,
      );
      i = end;
      continue;
    }
    const char = text[i] ?? "";
    if ((char === "^" || char === "_") && i + 1 < text.length) {
      let body: string;
      let next: number;
      if (text[i + 1] === "{") {
        [body, next] = group(text, i + 1);
      } else {
        body = /^[\w.]+/.exec(text.slice(i + 1))?.[0] ?? "";
        next = i + 1 + body.length;
      }
      if (body) {
        flush();
        const Mark = char === "^" ? Sup : Sub;
        out.push(<Mark key={out.length}>{parse(body)}</Mark>);
        i = next;
        continue;
      }
    }
    plain += char;
    i++;
  }
  flush();
  return out;
}

function expression(text: string) {
  const symbols = Object.entries(SYMBOLS).reduce(
    (acc, [name, symbol]) => acc.replaceAll(name, symbol),
    text,
  );
  return <>{parse(symbols)}</>;
}

export function MathTool({ args }: Props<MathInput>) {
  const steps = list(args.steps).flatMap((step) => {
    const text = str(step.expression);
    if (!text) return [];
    return [
      {
        expression: expression(text),
        ...(step.note ? { note: step.note } : {}),
      },
    ];
  });
  const visible = useReveal(steps.length, 260);
  if (steps.length === 0) return <Pending label="Working it out" />;
  return (
    <MathBlock
      {...(args.label ? { label: args.label } : {})}
      steps={steps}
      visibleSteps={visible}
    />
  );
}

const ZOOM_STEP = 0.25;

export function DiagramTool({ args }: Props<DiagramInput>) {
  const [zoom, setZoom] = useState(1);
  const svg = str(args.svg)?.trim() ?? "";
  const ready = svg.startsWith("<svg") && /<\/svg>$/.test(svg);
  const title = str(args.title) ?? "Diagram";
  return (
    <Diagram
      title={title}
      zoom={zoom}
      onZoomIn={() => setZoom((z) => Math.min(2.5, z + ZOOM_STEP))}
      onZoomOut={() => setZoom((z) => Math.max(0.5, z - ZOOM_STEP))}
      onReset={() => setZoom(1)}
    >
      {ready ? (
        // An SVG drawn as an image runs no script and loads nothing else, which keeps model-written markup inert.
        <picture className="contents">
          <img
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
            alt={title}
            className="block h-auto max-w-full"
          />
        </picture>
      ) : (
        <Pending label="Drawing" />
      )}
    </Diagram>
  );
}

export function FlowTool({ args }: Props<FlowInput>) {
  const nodes = list(args.nodes).flatMap((node) => {
    const id = str(node.id);
    const column = num(node.column);
    const row = num(node.row);
    if (!id || column === undefined || row === undefined) return [];
    return [
      {
        id,
        label: str(node.label) ?? "",
        column,
        row,
        state: node.state ?? "done",
      },
    ];
  });
  const edges = list(args.edges).flatMap((edge) => {
    const from = str(edge.from);
    const to = str(edge.to);
    return from && to ? [{ from, to }] : [];
  });
  const visible = useReveal(nodes.length, 140);
  if (nodes.length === 0) return <Pending label="Laying out the flow" />;
  return (
    <FlowGraph
      nodes={nodes}
      edges={edges}
      visibleCount={visible}
      className="max-w-fit"
    />
  );
}
