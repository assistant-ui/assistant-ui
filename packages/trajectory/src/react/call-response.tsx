"use client";

import { Fragment, useMemo, type RefObject } from "react";
import {
  textOf,
  tokenRuns,
  type CallNode,
  type CallStatus,
  type Code,
  type Input,
  type ResultNode,
  type TaskState,
  type Terminal,
} from "../tree/nodes.ts";
import { CommandCode, copyExact } from "./command-lines.tsx";
import { glued } from "./command-text.ts";
import { cn, CodeView, linesOf, TokenSpan } from "./content.tsx";
import { WrappedCode } from "./file-diff.tsx";
import { TaskChip } from "./progress.tsx";
import { ResponsePopover, type ResponseAnchor } from "./response-popover.tsx";
import { Folded, Section, SMALL_TEXT, STATE_COLOR } from "./rows.tsx";
import { TaskResponse } from "./tasks.tsx";
import { useTranscript } from "./transcript-context.ts";

/** A virtual anchor in `trigger`'s row: `rect` when it gives one, else the row itself. */
export const anchorAt = (
  trigger: RefObject<HTMLElement | null>,
  rect?: () => DOMRect | undefined,
): ResponseAnchor => ({
  get contextElement() {
    return trigger.current ?? undefined;
  },
  getBoundingClientRect: () =>
    rect?.() ?? trigger.current?.getBoundingClientRect() ?? new DOMRect(),
});

export function CallResponse({
  call,
  task,
  statement,
  open,
  onClose,
  anchor,
  trigger,
}: {
  call: CallNode;
  /** Where a command that was left running stands. */
  task?: TaskState | undefined;
  statement?: number;
  open: boolean;
  onClose: () => void;
  anchor: ResponseAnchor;
  trigger: RefObject<HTMLElement | null>;
}) {
  const { scroller } = useTranscript();
  const result: ResultNode | undefined = call.children?.[0];
  const terminal =
    result?.kind === "terminal" && statement !== undefined
      ? result.terminals[statement + 1]
      : undefined;
  const title = (terminal?.text ?? call.shell?.command ?? titleOf(call)).split(
    "\n",
    1,
  )[0];
  return (
    <ResponsePopover
      open={open}
      onClose={onClose}
      anchor={anchor}
      trigger={trigger}
      boundary={scroller}
      label={`Response: ${title}`}
    >
      {open ? (
        <>
          {result ? (
            <ResponseBody
              call={call}
              task={task}
              result={result}
              {...(statement !== undefined && { statement })}
            />
          ) : null}
          <LeftOut
            input={call.inputBytes}
            output={result?.bytes}
            shown={result !== undefined}
          />
        </>
      ) : null}
    </ResponsePopover>
  );
}

/** A call in its row's words. */
const titleOf = ({ label }: CallNode) =>
  [label.verb, label.subject].filter(Boolean).join(" ");

/** Bytes as people read them: "5 bytes", "1.2 KB", "3.4 MB". */
export const sizeOf = (n: number) =>
  n === 1
    ? "1 byte"
    : n < 1024
      ? `${n} bytes`
      : n < 1024 * 1024
        ? `${Math.round(n / 102.4) / 10} KB`
        : `${Math.round(n / (1024 * 102.4)) / 10} MB`;

/** What of a call isn't here, said under what is. */
function LeftOut({
  input,
  output,
  shown,
}: {
  input: number | undefined;
  output: number | undefined;
  shown: boolean;
}) {
  const facts = [
    input !== undefined && `Its input is cut: ${sizeOf(input)} in all.`,
    output !== undefined && `Its output is cut: ${sizeOf(output)} in all.`,
    !shown && "Its response isn't here.",
  ].filter((fact) => fact !== false);
  if (!facts.length) return null;
  return (
    <p
      data-slot="trajectory-transcript-left-out"
      className="text-muted-foreground px-4 pb-4 text-xs first:pt-4"
    >
      {facts.join(" ")}
    </p>
  );
}

/** What stands where a call has no output: `unknown`, the log doesn't say whether there was any. */
const NOTHING: Record<CallStatus, string> = {
  running: "Still running.",
  done: "No output.",
  failed: "No output.",
  unknown: "No output recorded.",
};

const STDERR = "text-red-700/90 dark:text-red-400/90";

/** What a stream shows: its text without the line break that ends it, or nothing when that leaves none. */
const printed = (code: Code | undefined) =>
  (code && textOf(code).replace(/\n$/, "")) || undefined;

/** The command a terminal shows: its own, else its call's pieces' text and tokens; of a call without a command, its row's words. */
function commandOf(terminal: Terminal, call: CallNode): Code {
  if (terminal.command) return terminal.command;
  const tokens: number[] = [];
  let at = 0;
  let end = 0;
  const pieces = call.shell?.pieces ?? [];
  const texts = call.shell
    ? pieces.map((piece) => textOf(piece.code))
    : [terminal.text ?? titleOf(call)];
  pieces.forEach((piece, i) => {
    for (const [start, stop, cls] of tokenRuns(piece.code.data?.tokens)) {
      tokens.push(at + start - end, stop - start, cls);
      end = at + stop;
    }
    at += texts[i]!.length + 1;
  });
  return {
    type: "element",
    tagName: "code",
    properties: {},
    children: [{ type: "text", value: texts.join("\n") }],
    data: { tokens },
  };
}

/**
 * A shell command's response as a terminal shows it: a prompt and the
 * command, what it printed (stderr in a muted red), the files it redirected
 * to, what it sent to /dev/null under a "discarded" divider, and a red exit
 * pill when it exited non-zero.
 */
function TerminalResponse({
  terminal,
  code,
  command,
  nothing,
  task,
}: {
  terminal: Terminal;
  code: Code;
  command: string;
  /** What to say where it has no output; nothing, where that is said elsewhere. */
  nothing: string | undefined;
  task: TaskState | undefined;
}) {
  const { exit, truncated, discarded, redirects, pipedTo } = terminal;
  const value = textOf(code);
  const lines = useMemo(() => linesOf(value, code.data?.tokens), [value, code]);
  const texts = value.split("\n");
  const cut = truncated ? "\n…" : "";
  const shown = (code: Code | undefined) =>
    printed(code) === undefined ? undefined : `${printed(code)}${cut}`;
  const out = shown(terminal.stdout);
  const err = shown(terminal.stderr);
  const kept = (text: string | undefined) =>
    text?.replace(/\n$/, "")
      ? `${text.replace(/\n$/, "")}${discarded?.truncated ? "\n…" : ""}`
      : undefined;
  const goneOut = kept(discarded?.stdout);
  const goneErr = kept(discarded?.stderr);
  const gone = Boolean(goneOut || goneErr || discarded?.truncated);
  const pre =
    "w-full font-mono text-xs leading-relaxed break-words whitespace-pre-wrap";
  return (
    <div
      data-slot="trajectory-transcript-terminal"
      className="flex flex-col items-start gap-1.5 p-4"
    >
      <div className="grid w-full grid-cols-[2ch_minmax(0,1fr)] font-mono">
        <span aria-hidden className="text-muted-foreground text-xs leading-5">
          $
        </span>
        <div onCopy={(event) => copyExact(event, command)}>
          <CommandCode>
            {lines.map((tokens, i) => (
              <Fragment key={i}>
                {i > 0 ? "\n" : null}
                <span className="line">
                  {tokens.map((token, j) => (
                    <TokenSpan key={j} token={token}>
                      {glued(token.text, texts[i]?.[token.column - 1] ?? " ")}
                    </TokenSpan>
                  ))}
                </span>
              </Fragment>
            ))}
          </CommandCode>
        </div>
      </div>
      {out ? <pre className={cn(pre, "text-foreground/90")}>{out}</pre> : null}
      {err ? <pre className={cn(pre, STDERR)}>{err}</pre> : null}
      {redirects?.map((redirect, i) => (
        <p key={i} className="text-muted-foreground text-xs">
          {redirect.fd === "stderr"
            ? "Sent stderr"
            : redirect.mode === "append"
              ? "Appended"
              : "Wrote"}
          {redirect.fd === "stdout" && redirect.bytes !== undefined
            ? ` ${sizeOf(redirect.bytes)}`
            : ""}{" "}
          to <span className="font-mono">{redirect.path}</span>
          {redirect.fd === "stderr" && redirect.bytes !== undefined
            ? ` (${sizeOf(redirect.bytes)})`
            : ""}
        </p>
      ))}
      {!out && !err && !gone && !redirects?.length && nothing ? (
        <p className="text-muted-foreground text-xs">
          {pipedTo ? (
            <>
              Piped to <span className="font-mono">{pipedTo}</span>
            </>
          ) : truncated ? (
            "Its output wasn't kept."
          ) : (
            nothing
          )}
        </p>
      ) : null}
      {gone ? (
        <div
          data-slot="trajectory-transcript-discarded"
          className="flex w-full flex-col gap-1.5"
        >
          <p className="text-muted-foreground flex items-center gap-2 text-[11px] after:flex-1 after:border-t after:border-dashed after:border-current after:opacity-40">
            discarded
          </p>
          {goneOut ? (
            <pre className={cn(pre, "text-muted-foreground")}>{goneOut}</pre>
          ) : null}
          {goneErr ? <pre className={cn(pre, STDERR)}>{goneErr}</pre> : null}
          {!goneOut && !goneErr ? (
            <p className="text-muted-foreground text-xs">
              discarded output wasn't text
            </p>
          ) : null}
        </div>
      ) : null}
      {exit ? (
        <span className="rounded-full bg-red-600/10 px-[7px] py-px text-[11px] leading-4 text-red-600 dark:bg-red-400/15 dark:text-red-400">
          exit {exit}
        </span>
      ) : null}
      {task ? (
        <span className="-ms-2">
          <TaskChip task={task} />
        </span>
      ) : null}
    </div>
  );
}

function ResponseBody({
  call,
  task,
  result,
  statement,
}: {
  call: CallNode;
  task: TaskState | undefined;
  result: ResultNode;
  statement?: number;
}) {
  // Of an output that is cut here, LeftOut says so.
  const nothing = result.bytes === undefined ? NOTHING[call.status] : undefined;
  switch (result.kind) {
    case "terminal": {
      const [whole = {}, ...recorded] = result.terminals;
      const picked = statement === undefined ? undefined : recorded[statement];
      const one = (terminal: Terminal, key?: number) => {
        const code = commandOf(terminal, call);
        return (
          <TerminalResponse
            key={key}
            terminal={terminal}
            code={code}
            nothing={nothing}
            task={terminal === whole ? task : undefined}
            command={
              terminal === whole
                ? (call.shell?.command ?? textOf(code))
                : (terminal.text ?? textOf(code))
            }
          />
        );
      };
      // A command drawn as written has no statements to open: what each recorded one printed follows the whole run's.
      if (call.shell?.statements || !recorded.length)
        return one(picked ?? whole);
      const said = (terminal: Terminal) =>
        Boolean(printed(terminal.stdout) || printed(terminal.stderr));
      return (
        <div className="[&>*+*]:border-border flex flex-col [&>*+*]:border-t">
          {(printed(whole.stderr) || whole.exit || !recorded.some(said)
            ? [whole, ...recorded]
            : recorded
          ).map(one)}
        </div>
      );
    }
    case "message":
      return <MessageResponse result={result} />;
    case "toolSearch":
      return <ToolSearchResponse result={result} />;
    case "skill":
      return <SkillResponse call={call} result={result} />;
    case "task":
      return <TaskResponse call={call} />;
    case "output": {
      const output = result.output ? textOf(result.output) : "";
      return (
        <div className="flex flex-col gap-4 p-4">
          {result.input ? <InputView input={result.input} /> : null}
          <Section label="Output">
            {output && result.agents ? (
              <p className="text-foreground/90 text-xs leading-relaxed break-words">
                {output}
              </p>
            ) : output ? (
              <pre
                className={cn(
                  "font-mono text-xs leading-relaxed break-words whitespace-pre-wrap",
                  call.status === "failed"
                    ? STATE_COLOR.failed
                    : "text-foreground/90",
                )}
              >
                {output}
              </pre>
            ) : nothing ? (
              <p className="text-muted-foreground text-xs">{nothing}</p>
            ) : null}
            {result.error ? (
              <p className={cn("mt-2 font-mono text-xs", STATE_COLOR.failed)}>
                {result.error}
              </p>
            ) : null}
          </Section>
        </div>
      );
    }
  }
}

type Result<K extends ResultNode["kind"]> = Extract<ResultNode, { kind: K }>;

/** A skill call: the skill, what it is for, its arguments, and the instructions it loaded (else what the call said). */
function SkillResponse({
  call,
  result,
}: {
  call: CallNode;
  result: Result<"skill">;
}) {
  const { instructions } = call;
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-0.5">
        <p className="font-mono text-sm font-medium">{result.name}</p>
        {result.description ? (
          <p className="text-muted-foreground text-xs leading-relaxed">
            {result.description}
          </p>
        ) : null}
      </div>
      {result.args ? (
        <Section label="Arguments">
          <p className={cn(SMALL_TEXT, "font-mono break-words")}>
            {result.args}
          </p>
        </Section>
      ) : null}
      {result.failure !== undefined ? (
        <p className={cn("font-mono text-xs", STATE_COLOR.failed)}>
          {result.failure}
        </p>
      ) : instructions ? (
        <Section label="Instructions">
          <Folded node={instructions} lines={10} />
        </Section>
      ) : result.output ? (
        <p className="text-muted-foreground text-xs">{result.output}</p>
      ) : null}
    </div>
  );
}

/** A message to another agent: who it went to, its gist, its words, and what became of it. */
function MessageResponse({ result }: { result: Result<"message"> }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium">
          {result.to
            ? `Message to ${result.to}`
            : result.broadcast
              ? "Broadcast"
              : "Message"}
        </p>
        {result.summary ? (
          <p className="text-muted-foreground text-xs">{result.summary}</p>
        ) : null}
      </div>
      {result.message?.type === "root" ? (
        <Folded node={result.message} />
      ) : result.message ? (
        <CodeView code={result.message} />
      ) : null}
      <p
        className={cn(
          "text-xs",
          result.delivery.failed ? STATE_COLOR.failed : "text-muted-foreground",
        )}
      >
        {result.delivery.text}
      </p>
      <details className="group text-xs">
        <summary className="text-muted-foreground hover:text-foreground select-none">
          Raw call
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <CodeView code={result.args} />
          {result.output ? (
            <pre className="text-foreground/90 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
              {result.output}
            </pre>
          ) : null}
        </div>
      </details>
    </div>
  );
}

/** A ToolSearch call: what it asked for and the tools it loaded, by name. */
function ToolSearchResponse({ result }: { result: Result<"toolSearch"> }) {
  return (
    <div className="flex flex-col gap-4 p-4">
      {result.query !== undefined ? (
        <Section label="Query">
          <p className="text-foreground/90 font-mono text-xs break-words">
            {result.query}
          </p>
        </Section>
      ) : null}
      <Section label="Loaded">
        {result.loaded?.length ? (
          <ul className="text-foreground/90 flex flex-col gap-0.5 font-mono text-xs break-all">
            {result.loaded.map((name, i) => (
              <li key={i}>{name}</li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-xs">
            {result.loaded === undefined ? "No result recorded." : "No tools."}
          </p>
        )}
        {result.said && !result.error ? (
          <p className="text-muted-foreground mt-1 text-xs break-words whitespace-pre-wrap">
            {result.said}
          </p>
        ) : null}
        {result.error ? (
          <p className={cn("mt-1 font-mono text-xs", STATE_COLOR.failed)}>
            {result.error}
          </p>
        ) : null}
      </Section>
    </div>
  );
}

function InputView({ input }: { input: Input }) {
  if ("change" in input) {
    return (
      <Section label="Change">
        <WrappedCode code={input.change} diff />
      </Section>
    );
  }
  if ("content" in input) {
    return (
      <Section label="Content">
        <WrappedCode code={input.content} />
      </Section>
    );
  }
  if ("prompt" in input) {
    return (
      <>
        {input.description ? (
          <p className="text-sm font-medium">{input.description}</p>
        ) : null}
        <Section label="Prompt">
          <Folded node={input.prompt} lines={4} />
        </Section>
      </>
    );
  }
  if ("fields" in input) {
    return (
      <Section label="Input">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs leading-relaxed">
          {input.fields.map(([key, value]) => (
            <Fragment key={key}>
              <dt className="text-muted-foreground">{key}</dt>
              <dd className="text-foreground/90 min-w-0 break-words whitespace-pre-wrap">
                {value}
              </dd>
            </Fragment>
          ))}
        </dl>
      </Section>
    );
  }
  return (
    <Section label="Input">
      <CodeView code={input.json} />
    </Section>
  );
}
