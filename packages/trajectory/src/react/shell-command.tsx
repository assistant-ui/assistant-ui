"use client";

import {
  Fragment,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type RefObject,
} from "react";
import { TerminalIcon } from "lucide-react";
import {
  commandState,
  stateWord,
  statusOf,
  stopOf,
  type Stops,
} from "../tree/background.ts";
import {
  textOf,
  type CallNode,
  type Notice,
  type Piece,
  type Shell,
} from "../tree/nodes.ts";
import { anchorAt, CallResponse } from "./call-response.tsx";
import {
  across,
  columns,
  CommandCode,
  copyExact,
  DiffLineRow,
  GUIDE,
  guideAt,
  hangOf,
  tidy,
} from "./command-lines.tsx";
import { glued, plain } from "./command-text.ts";
import { cn, linesOf, TokenSpan, type Token } from "./content.tsx";
import { TaskChip } from "./progress.tsx";
import {
  ICON,
  QUIET,
  QUIET_OPACITY,
  ROW,
  ROW_BASE,
  RUNNING,
  STATE_COLOR,
} from "./rows.tsx";
import { sedSpansIn, type SedSpan, type Substitution } from "./sed.ts";

type Box = { left: number; top: number; width: number; height: number };

/**
 * Each statement's boxes in the command's box, one per row its text takes,
 * measured from the drawn lines: again when the lines are drawn again or the
 * command's width changes.
 */
function useStatementBoxes(
  ref: RefObject<HTMLSpanElement | null>,
  statements: Shell["statements"],
): Box[][] {
  const [boxes, setBoxes] = useState<Box[][]>([]);
  useEffect(() => {
    const box = ref.current;
    if (!box || !statements?.length) return;
    const at = (line: Element, column: number): [Node, number] => {
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      let last: Node = line;
      let left = column;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? "";
        for (let i = 0; i < text.length; i++) {
          if (text[i] === "\u200B" || text[i] === "\u2060") continue;
          if (left === 0) return [node, i];
          left--;
        }
        last = node;
      }
      return [last, last.textContent?.length ?? 0];
    };
    const measure = () => {
      const origin = box.getBoundingClientRect();
      const out: Box[][] = [];
      for (const statement of statements) {
        const rects: Box[] = [];
        for (let g = statement.line; g <= statement.endLine; g++) {
          const bodyEl = box.querySelector<HTMLElement>(
            `[data-body-from="${g}"]`,
          );
          if (bodyEl) {
            const r = bodyEl.getBoundingClientRect();
            if (r.width && r.height) {
              rects.push({
                left: r.left - origin.left - 2,
                top: r.top - origin.top,
                width: r.width + 4,
                height: r.height,
              });
            }
            const span = Number(bodyEl.dataset["bodyLines"]) || 1;
            g += Math.max(span, 1) - 1;
            continue;
          }
          const line = box.querySelector(`[data-command-line="${g}"]`);
          if (!line) return;
          const text = plain(line.textContent ?? "");
          const from =
            g === statement.line
              ? statement.start
              : text.length - text.trimStart().length;
          const to =
            g === statement.endLine
              ? Math.min(statement.end, text.length)
              : text.length;
          if (to <= from) continue;
          const range = document.createRange();
          range.setStart(...at(line, from));
          range.setEnd(...at(line, to));
          if (typeof range.getClientRects !== "function") return;
          const rows = new Map<number, DOMRect[]>();
          for (const rect of range.getClientRects()) {
            if (!rect.width) continue;
            const row = Math.round(rect.top);
            rows.set(row, [...(rows.get(row) ?? []), rect]);
          }
          for (const row of rows.values()) {
            const left = Math.min(...row.map((r) => r.left));
            const right = Math.max(...row.map((r) => r.right));
            const top = Math.min(...row.map((r) => r.top));
            const bottom = Math.max(...row.map((r) => r.bottom));
            rects.push({
              left: left - origin.left - 2,
              top: top - origin.top,
              width: right - left + 4,
              height: bottom - top,
            });
          }
        }
        out.push(rects);
      }
      setBoxes((before) =>
        JSON.stringify(before) === JSON.stringify(out) ? before : out,
      );
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(box);
    const mutations = new MutationObserver(measure);
    mutations.observe(box, { childList: true, subtree: true });
    return () => {
      resize.disconnect();
      mutations.disconnect();
    };
  }, [ref, statements]);
  return boxes;
}

const SKIPPED = "Didn't run: an earlier command failed";

const STATEMENT = {
  failed: "bg-red-600/[0.07] dark:bg-red-400/10",
  hover: "bg-foreground/[0.06] dark:bg-foreground/[0.09]",
  failedHover: "bg-red-600/[0.14] dark:bg-red-400/20",
};

/** A command, drawn again only when it or its own stop changes. */
export const ShellCommand = memo(function ShellCommand({
  call,
  shell,
  stops,
}: {
  call: CallNode;
  shell: Shell;
  stops: Stops;
}) {
  const stop = useMemo(() => stopOf(call, stops), [call, stops]);
  return <CommandRow call={call} shell={shell} stop={stop} />;
});

const CommandRow = memo(function CommandRow({
  call,
  shell,
  stop,
}: {
  call: CallNode;
  shell: Shell;
  stop: Notice | undefined;
}) {
  const task = useMemo(() => commandState(call, stop), [call, stop]);
  const state = statusOf(call, task);
  const { statements, role: rowRole } = shell;
  const skipped = useMemo(() => new Set(shell.skipped), [shell.skipped]);
  const readLines = useMemo(() => new Map(shell.quiet), [shell.quiet]);
  const seds = useMemo(() => sedsOf(shell, state === "failed"), [shell, state]);
  const box = useRef<HTMLSpanElement>(null);
  const boxes = useStatementBoxes(box, statements);
  const [hover, setHover] = useState<number>();
  const [markHover, setMarkHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [rowHover, setRowHover] = useState(false);

  const under = (event: MouseEvent) => {
    const origin = box.current?.getBoundingClientRect();
    if (!origin) return undefined;
    const x = event.clientX - origin.left;
    const y = event.clientY - origin.top;
    const i = boxes.findIndex((rects) =>
      rects.some(
        (r) =>
          x >= r.left &&
          x <= r.left + r.width &&
          y >= r.top &&
          y <= r.top + r.height,
      ),
    );
    return i < 0 ? undefined : i;
  };

  // What's open: the command a click picked (one that ran), or the whole call
  // (-1: from the keyboard, or without a per-command record). A click on
  // what's open closes it.
  const [opened, setOpened] = useState<number>();
  const row = useRef<HTMLButtonElement>(null);
  const onClick = (event: MouseEvent) => {
    const i = !statements || event.detail === 0 ? -1 : (under(event) ?? -2);
    if (i === -2 || (i >= 0 && statements?.[i]?.state === "skipped")) {
      return setOpened(undefined);
    }
    setOpened(opened === i ? undefined : i);
  };
  // It points at the open command's first box, else the row.
  const anchor = useMemo(
    () =>
      anchorAt(row, () => {
        const origin = box.current?.getBoundingClientRect();
        const first =
          opened !== undefined && opened >= 0 ? boxes[opened]?.[0] : undefined;
        return origin && first
          ? new DOMRect(
              origin.left + first.left,
              origin.top + first.top,
              first.width,
              first.height,
            )
          : undefined;
      }),
    [opened, boxes],
  );
  const hovered = hover === undefined ? undefined : statements?.[hover];
  const first = shell.pieces[0] ? textOf(shell.pieces[0].code) : "";

  return (
    <>
      <button
        ref={row}
        type="button"
        data-slot="trajectory-transcript-command"
        data-action-id={call.id}
        data-status={state}
        aria-haspopup="dialog"
        aria-expanded={opened !== undefined}
        aria-label={`${shell.description ?? first.split("\n", 1)[0] ?? ""}${task ? `, ${stateWord(task)}` : state === "unknown" ? "" : `, ${state}`}: show the response`}
        title={
          hovered?.state === "skipped"
            ? SKIPPED
            : hovered?.noExit
              ? "Exit status not recorded"
              : undefined
        }
        onClick={onClick}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onMouseMove={(event) => statements && setHover(under(event))}
        onMouseEnter={() => setRowHover(true)}
        onMouseLeave={() => {
          setHover(undefined);
          setMarkHover(false);
          setRowHover(false);
        }}
        className={cn(
          statements ? ROW_BASE : ROW,
          !statements &&
            rowRole === "read" &&
            cn(
              QUIET_OPACITY,
              "transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100",
            ),
        )}
      >
        <span
          title={
            state === "failed"
              ? "Failed"
              : state === "done"
                ? "Done"
                : state === "running"
                  ? "Running"
                  : undefined
          }
          onMouseEnter={() => setMarkHover(true)}
          onMouseLeave={() => setMarkHover(false)}
          className={cn(
            "flex h-5 items-center transition-opacity duration-150",
            rowRole === "read" && state === "done"
              ? "text-muted-foreground"
              : STATE_COLOR[state],
            statements &&
              rowRole === "read" &&
              !markHover &&
              !focused &&
              hover === undefined &&
              QUIET_OPACITY,
            state === "running" && RUNNING,
          )}
        >
          <TerminalIcon className={ICON} strokeWidth={1.5} />
        </span>
        <span
          ref={box}
          onCopy={(event) => copyExact(event, shell.command)}
          className={cn(QUIET, "relative flex min-w-0 flex-col")}
          style={
            (markHover || focused || (!statements && rowHover)
              ? { "--st-all": 1 }
              : hover !== undefined
                ? { [`--st-${hover}`]: 1 }
                : undefined) as CSSProperties | undefined
          }
        >
          {boxes.map((rects, i) =>
            rects.map((rect, j) => {
              // The boxes are those of the statements measured last: a command that grew may have fewer, or none.
              const statement = statements?.[i];
              if (!statement) return null;
              const failed = statement.state === "failed";
              return (
                <span
                  key={`${i}-${j}`}
                  aria-hidden
                  data-statement={statement.state}
                  style={rect}
                  className={cn(
                    "pointer-events-none absolute rounded-[3px]",
                    markHover || hover === i
                      ? failed
                        ? STATEMENT.failedHover
                        : STATEMENT.hover
                      : failed && STATEMENT.failed,
                  )}
                />
              );
            }),
          )}
          {shell.pieces.map((piece, i) => (
            <CommandPiece
              key={i}
              piece={piece}
              skipped={skipped}
              readLines={readLines}
              seds={seds}
            />
          ))}
        </span>
        {task ? (
          <span className="col-start-2 -ms-2 -mt-2">
            <TaskChip task={task} />
          </span>
        ) : null}
      </button>
      <CallResponse
        call={call}
        task={task}
        {...(opened !== undefined && opened >= 0 && { statement: opened })}
        open={opened !== undefined}
        onClose={() => setOpened(undefined)}
        anchor={anchor}
        trigger={row}
      />
    </>
  );
});

/**
 * Each line's spans of a sed editing files in place, by line in the folded
 * command: in bash outside a heredoc's body, unless the sed failed or never
 * ran (`sed -i ''` fails on GNU sed), as far as its statement's record or the
 * row's own status tells.
 */
function sedsOf(shell: Shell, failed: boolean): Map<number, SedSpan[]> {
  const seds = new Map<number, SedSpan[]>();
  for (const piece of shell.pieces) {
    const classes = piece.code.properties["className"];
    const bash = Array.isArray(classes) && classes.includes("language-bash");
    if (!bash || piece.block?.body || piece.kinds !== undefined) continue;
    textOf(piece.code)
      .split("\n")
      .forEach((text, i) => {
        const line = piece.from + i;
        const state =
          shell.statements?.find((s) => s.line <= line && line <= s.endLine)
            ?.state ?? "unknown";
        if (
          state === "skipped" ||
          state === "failed" ||
          (state === "unknown" && failed)
        )
          return;
        const spans = sedSpansIn(text);
        if (spans.length) seds.set(line, spans);
      });
  }
  return seds;
}

/** A line's tokens cut at each sed span's ends, and each span's tokens grouped: an option's muted, a script's as one. */
function withSeds(
  tokens: Token[],
  spans: readonly SedSpan[] | undefined,
): (Token | { sed: Extract<SedSpan, { kind: "script" }>; text: string })[] {
  if (!spans?.length) return tokens;
  const cuts = spans.flatMap((span) => [span.start, span.end]);
  const pieces = tokens.flatMap((token) => {
    const out: Token[] = [];
    let from = 0;
    for (const cut of cuts) {
      const at = cut - token.column;
      if (at > from && at < token.text.length) {
        out.push({
          ...token,
          text: token.text.slice(from, at),
          column: token.column + from,
        });
        from = at;
      }
    }
    out.push({
      ...token,
      text: token.text.slice(from),
      column: token.column + from,
    });
    return out;
  });
  const out: ReturnType<typeof withSeds> = [];
  for (const token of pieces) {
    const span = spans.find(
      (s) => token.column >= s.start && token.column < s.end,
    );
    if (!span) out.push(token);
    else if (span.kind === "option") out.push({ ...token, muted: true });
    else {
      const last = out.at(-1);
      if (last && "sed" in last && last.sed === span) last.text += token.text;
      else out.push({ sed: span, text: token.text });
    }
  }
  return out;
}

/** Text drawn by CSS, outside the line's text, so columns and copies keep the command as written. */
function Drawn({ text, className }: { text: string; className: string }) {
  return (
    <span
      data-text={text}
      className={cn("before:content-[attr(data-text)]", className)}
    />
  );
}

/**
 * A sed script drawn as its substitutions, each `find → replace` with its
 * flags small; a deletion is its find alone, struck. The script stays in the
 * text, hidden, and shows whole on hover.
 */
function SedScript({
  script,
  substitutions,
}: {
  script: string;
  substitutions: readonly Substitution[];
}) {
  return (
    <>
      <span style={{ display: "none" }}>{script}</span>
      <span data-sed="" title={script}>
        {substitutions.map((sub, k) => (
          <Fragment key={k}>
            {k > 0 && <Drawn text=";" className="text-muted-foreground pe-1" />}
            <Drawn
              text={glued(sub.find)}
              className="rounded-[3px] bg-red-600/[0.10] px-0.5 text-red-700 line-through decoration-red-700/50 dark:bg-red-400/[0.12] dark:text-red-400 dark:decoration-red-400/50"
            />
            {sub.replace !== "" && (
              <>
                <Drawn text="→" className="text-muted-foreground px-1" />
                <Drawn
                  text={glued(sub.replace)}
                  className="rounded-[3px] bg-emerald-600/[0.14] px-0.5 text-emerald-700 dark:bg-emerald-400/[0.16] dark:text-emerald-400"
                />
              </>
            )}
            {sub.flags && (
              <Drawn
                text={sub.flags}
                className="text-muted-foreground ms-0.5 text-[10px]"
              />
            )}
          </Fragment>
        ))}
      </span>
    </>
  );
}

const STRUCK: CSSProperties = {
  textDecoration: "line-through",
  textDecorationColor: "color-mix(in srgb,currentColor 60%,transparent)",
};

/**
 * One piece of a command: each line on the command's grid of columns, its
 * rows after the first hanging 4 columns in from its text, its indent guides,
 * what only connects muted, and a line that never ran faded and struck
 * through.
 */
function CommandPiece({
  piece,
  skipped,
  readLines,
  seds,
}: {
  piece: Piece;
  skipped: ReadonlySet<number>;
  readLines: ReadonlyMap<number, number>;
  seds: ReadonlyMap<number, SedSpan[]>;
}) {
  const value = textOf(piece.code);
  const lines = useMemo(
    () => linesOf(value, piece.code.data?.tokens, piece.muted),
    [value, piece],
  );
  const texts = value.split("\n");
  const { kinds, block } = piece;
  // A block sits in from the command by its own columns and the two of its padding.
  const edge = block ? -columns(block.at) - 2 : 0;
  const drawn = (
    <CommandCode>
      {lines.map((tokens, i) => {
        const line = piece.lines[i] ?? [0, 4, []];
        if (kinds !== undefined) {
          return (
            <DiffLineRow
              key={i}
              tokens={tokens}
              line={line}
              kind={kinds[i] ?? " "}
              text={texts[i] ?? ""}
              edge={edge}
            />
          );
        }
        const [, hang, guides] = line;
        const index = piece.from + i;
        const readIdx = readLines.get(index);
        const text = texts[i] ?? "";
        const indent = hang - 4;
        const struck = skipped.has(index);
        return (
          <span
            key={i}
            data-command-line={index}
            style={{
              display: "block",
              position: "relative",
              minHeight: "1lh",
              ...hangOf(line, text),
              ...(struck
                ? { opacity: 0.45 }
                : readIdx !== undefined
                  ? {
                      opacity: `var(--st-all,var(--st-${readIdx},var(--quiet)))`,
                      transition: "opacity 120ms ease",
                    }
                  : {}),
            }}
          >
            {withSeds(tokens, seds.get(index)).map((token, j) => {
              if ("sed" in token) {
                return (
                  <SedScript
                    key={j}
                    script={token.text}
                    substitutions={token.sed.substitutions}
                  />
                );
              }
              const content = tidy(token, text, !block?.body);
              if (!struck || token.column + token.text.length <= indent) {
                return (
                  <TokenSpan key={j} token={token}>
                    {content}
                  </TokenSpan>
                );
              }
              const lead = Math.max(0, indent - token.column);
              if (lead === 0) {
                return (
                  <TokenSpan key={j} token={token} style={STRUCK}>
                    {content}
                  </TokenSpan>
                );
              }
              return (
                <TokenSpan key={j} token={token}>
                  {token.text.slice(0, lead)}
                  <span style={STRUCK}>{token.text.slice(lead)}</span>
                </TokenSpan>
              );
            })}
            {guides.map(([column, wraps], g) => (
              <span
                key={g}
                aria-hidden="true"
                className={GUIDE}
                style={{
                  left: guideAt(column, edge),
                  top: wraps ? "1lh" : 0,
                  bottom: 0,
                }}
              />
            ))}
          </span>
        );
      })}
    </CommandCode>
  );
  if (!block) return drawn;
  return (
    <span
      {...(block.body && {
        "data-body-from": piece.from,
        "data-body-lines": piece.count,
      })}
      // One level under its command, a guide on its left. In the code's own font and size, so its `ch` is the code's.
      className="relative block font-mono text-[12.5px]"
      style={{
        marginInlineStart: across(columns(block.at)),
        paddingInlineStart: "2ch",
      }}
    >
      <span
        aria-hidden="true"
        className={GUIDE}
        style={{ insetInlineStart: 0, top: 0, bottom: 0 }}
      />
      {drawn}
    </span>
  );
}
