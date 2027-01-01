# `@assistant-ui/trajectory`

The trajectory format: what a coding agent did in a run, as sessions, trajectories and their steps, with a parser and converters from agents' own logs.

The format is inspired by [ATIF](https://github.com/harbor-framework/harbor/pull/4134), the Agent Trajectory Interchange Format of the Harbor framework, and shares its document shape.

## Install

```sh
npm install @assistant-ui/trajectory
```

`react` and `react-dom` are optional peers that only `/react` and `/react/tree` need; `statewire` is an optional peer that only `/stream/statewire` needs.

## Agents and sources

| Agent | Source | What it gives |
| --- | --- | --- |
| Claude Code | log files | documents (`claudeCode`, `claudeCodeFold`), the last messages (`readMessages`), a call's whole output (`readOutput`) |
| | live stream: the CLI's JSON stream, or the Agent SDK's messages | the answer being written (`claudeCodeStream`) |
| Codex | log files (rollouts) | documents (`codex`, `codexFold`), the last messages (`readMessages`), a call's whole output (`readOutput`) |
| | live stream: the app-server's notifications | the answer being written (`codexStream`) |
| T3 Code | database | documents (`t3code`, `t3codeFold`), the last messages (`readT3CodeMessages`) |
| | live stream: its thread stream | documents that grow with it (`t3codeFold`) |
| Antigravity | log files | documents (`antigravity`, `antigravityFold`) |
| OpenCode | an exported session | documents (`fromOpenCode`) |

## Reading a document

```ts
import { parseTrajectory, readAtif } from "@assistant-ui/trajectory";

const document = parseTrajectory(text);
```

`parseTrajectory` reads a `"trajectories"` document written as JSON lines: a `meta` row first, then session, trajectory, step and extension rows. It accepts schema version `trajectory-v1`, and ATIF v2 (`ATIF-v2.x`). Steps may arrive interleaved, unknown fields and row types are kept or skipped, and a last line cut short mid-write is dropped.

`readAtif` reads an ATIF v2 file from another tool and returns it as a `trajectory-v1` document.

## Converting an agent's logs

```ts
import { claudeCode, converters } from "@assistant-ui/trajectory/convert";

const document = claudeCode.convert(files);
```

`files` maps each of a session's files, by its path in the agent's store, to its text. `converters` holds the converters by agent name (Claude Code and Antigravity). The same entry point exports `codex`, `t3code`, `fromTracehub` (a TraceHub upload), and `fromOpenCode` (one parsed session export).

Each log converter is a fold that reads a line at a time (`claudeCodeFold`, `codexFold`, `antigravityFold`, `t3codeFold`), so a reader following a log as it grows gets the document `convert` gives for the same lines. Converters write schema version `trajectory-v1`.

T3 Code keeps its threads in one SQLite database (`~/.t3/userdata/statev2.sqlite`), whichever provider runs them, so `t3codeFold({ path, thread })` takes a JSON record per line instead of a log's lines: a turn item (`payload_json` of `orchestration_v2_projection_turn_items`; one whose id came before replaces it), and the thread's other records as events, `{ event: { type: "run.updated", payload } }`. The items alone give the steps; the runs, provider turns, nodes and runtime requests add how a turn ended, its model and tokens, and the answers to questions and permission prompts. It also reads T3 Code's own thread stream (snapshots, events and text deltas). `t3codeSessionDocument` joins a thread with its subagents' threads.

For OpenCode, save the JSON from `opencode session export <session-id>` (1.x uses `opencode export <session-id>`) to `session.json` and pass the parsed object to `fromOpenCode`.

```ts
import { readFile } from "node:fs/promises";
import { fromOpenCode } from "@assistant-ui/trajectory/convert";

const text = await readFile("session.json", "utf8");
const document = fromOpenCode(JSON.parse(text));
```

## The last messages of a long log

```ts
import { logFormats, readMessages } from "@assistant-ui/trajectory/convert";

const format = logFormats["claude-code"]({ path, session });
const { messages, above } = readMessages(format, linesFromTheEnd, { count: 50 });
```

`readMessages` reads a Claude Code or Codex log from its end up, for a reader that never holds the whole file. `linesFromTheEnd` gives the log's complete lines, the last one first, each as `{ text, at, end }` (where it starts and ends in the file, in bytes: a Codex rollout names a place in another one that way); it isn't asked for more than the page needs. One answer from the model is one message, with its tool calls whole inside it: what went in, a preview of the output and its size. A message's `id` is the agent's own, so reading a grown log again gives the same messages under the same ids. Words that were delivered twice can come on two pages, under one id: show them once. When a session was rewound, the messages are those of the branch it is on now. `from` says who a message came from that a channel brought; words a person sent through harness-launcher, which checked their signature, are theirs, under the id they were sent with. What another agent of a Codex thread's tree wrote to this one (the parent's words to a sub-agent, a sub-agent's to its parent) is a `user` message whose `from.name` is that agent's path, as Codex records it, with the channel `codex`; it is never `signed`. In a Codex rollout that holds only where Codex's log says that harness-launcher wrote the whole text, and what Codex tells only the model (its instructions, the environment) is left out.

A call's `preview` is the first 2,000 characters of its output. `readOutput(format, linesFromTheEnd, { message, call })` gives the whole of it, as the log holds it: `message` is the id of the message the call is in, and the lines can start at the log's end or anywhere below that message. Claude Code keeps a large output in a file of its own and only its start in the log. Pass `saved`, a function from that file's path in the agent's store to its text, and the output is the file's; it is asked only for this call's file. The path is the session's folder (its main log's path without `.jsonl`; a sub-agent's log has its session's), then `tool-results/` and the file's name. `bytes` is left out where neither the log nor a file holds the whole.

A call in a Claude Code log can say more: `ended` is `"denied"` when it wasn't allowed (by a person or a rule) and `"stopped"` when the turn was stopped, and `answers` is what the person answered to an `AskUserQuestion`, by the question's text. Words that were taken in while it worked have the id they were sent with. What Claude Code writes in a person's name or in tags of its own is shown as what it is: that a turn was stopped is a `system` message, and a command is what was typed (`/compact`), its answer a `system` message.

A message says of a picture or file only that it is there (`media`). `readMedia(format, linesFromTheEnd, { message, index })` gives the one itself as `{ mediaType, uri }`: `index` counts the message's `media` parts from 0. `uri` is a `data:` address, or the web address where the log has only that; undefined: the log doesn't hold it.

`above` is where the page above starts, and undefined at the conversation's beginning: pass the lines that end at or before `above.at`, and `above.line` as `tip`. With `above.log`, those lines are in another Codex rollout, the one with that id. Rare things to know: Claude Code can write a session's last lines again under a compaction's summary, and a message written twice can then be on two pages, under one id; keep the upper one. The same goes for a person's words that were delivered twice, so a page can hold a message fewer than `count`. And where a line names a parent the log doesn't hold, the conversation begins at that line. Codex starts a sub-agent's rollout with a copy of its parent's history, unless it goes on after a revert, where the history is in another rollout; the first line says at which line the sub-agent's own begins. `codexStart(linesFromTheStart)` gives that place in bytes, reading no further than that line (0 where the first line says none, or where there is no copy): find it once for a file and pass it as `logFormats.codex({ path, session, start })`, and no page goes above it. Without `start` the copy is read as the rollout's own.

T3 Code keeps no log but a database, so its threads have a reader of their own, which gives the same messages and pages:

```ts
import { readT3CodeMessages } from "@assistant-ui/trajectory/convert";

const { messages, above } = readT3CodeMessages(
  { path, thread, records, rows: itemsFromTheEnd },
  { count: 50 },
);
```

`itemsFromTheEnd` gives the `payload_json` of the thread's turn items, ordered by `ordinal` and then `turn_item_id`, the last one first. `records` are its runs, run attempts, provider turns, nodes and runtime requests, as `t3codeFold` takes them. For the page above, pass the items from `above` on (`above.at` is its ordinal, `above.line` its id; that item too), and `above.line` as `tip`. T3 Code doesn't record where one answer of the model ends, so that is worked out from the order and times of the items, and a message's `id` is that of its first item. Read the database rather than T3 Code's thread stream where you can: the stream leaves out finished calls' outputs and diffs.

Codex's app-server streams an answer before the rollout has it. Make one `const stream = codexStream()` for each thread and give `stream.push(notification)` each of its notifications, in order: it returns the answer being written, or undefined when there is none. An answer that begins with thinking or text has the id `readMessages` gives it later, where the rollout has that id once; one whose first item is a call has that call's id in the rollout instead.

Claude Code writes an answer into its log once it is done. Until then it is in the JSON stream of `claude` (`--output-format stream-json --verbose --include-partial-messages`) and, as the same messages, in what the Agent SDK's `query` yields with `includePartialMessages: true`. Make one `const stream = claudeCodeStream()` for each session and give `stream.push(message)` each message, in order: it returns the answer being written, or the last one written, and undefined before the first.

```ts
import { query } from "@anthropic-ai/claude-agent-sdk";
import { claudeCodeStream } from "@assistant-ui/trajectory/convert";

const stream = claudeCodeStream();
for await (const message of query({
  prompt,
  options: { includePartialMessages: true },
}))
  show(stream.push(message));
```

It has the id `readMessages` gives the answer later, and the same parts in the same order: thinking, text, and calls with their input (empty until it is whole), status and results. Its `status` is `streaming` until the model is done with it; from then on it is the log's message, but for some milliseconds in `at`. An answer that broke off (its connection, or an older Claude Code that was stopped) can have a last, unfinished part that the log never gets. It stays until the next answer begins, also after the turn, since the log can be behind: `aheadOfLog`, below, joins the two. A subagent's own messages are left out, and so is what Claude Code says itself, such as an API error: that comes whole, in the log.

### The log and the stream together

> Experimental, like `readMedia` and a call's `ended` and `answers` above: these can change in any release.

```ts
import {
  aheadOfLog,
  claudeCodeStream,
  readMessages,
} from "@assistant-ui/trajectory/convert";

const stream = claudeCodeStream();
const ahead = aheadOfLog();

function onMessage(message) {
  ahead.put(stream.push(message));
  show();
}
function show() {
  const { messages } = readMessages(format, linesFromTheEnd(), { count: 50 });
  draw(ahead.join(messages));
}
```

`aheadOfLog` keeps what a conversation's log doesn't have yet. `put` takes each message `claudeCodeStream` or `codexStream` returns, and a person's own words under the id they were sent with, once the agent took them. `join` gives the log's last messages with those: each message once, in its place, as whichever of the two says more of it has it, and what the log lacks at the end. Nothing shows twice, and nothing goes away for a moment when an answer is finished or the next one begins. A message is let go once the log says as much, or has an answer that began after it: what the log lacks by then it will never have, such as half a sentence whose connection broke. Use one for each conversation, and read the log again whenever it grew.

## The transcript tree

```ts
import { highlight, toHast, toTree } from "@assistant-ui/trajectory/tree";

const tree = await highlight(toTree(document));
```

`toTree` turns a document into the tree a transcript draws: a small [unist](https://github.com/syntax-tree/unist) tree of five node types (`trajectory`, `subagent`, `step`, `call`, `result`) holding the run's structure and relations as fields (a call's status, timing and result; a subagent's notifications folded onto the call that started it; each subagent after the step whose call started it), with everything people read inside as [hast](https://github.com/syntax-tree/hast): prose, thinking and skill instructions from markdown, code, diffs and command output.

Code is a hast `<code>` element with a `language-xx` class. `highlight` adds its colors as `data.tokens`: numbers read three at a time as `[gap, length, class]`, `class` an index into `TOKEN_CLASSES`. Anything that doesn't read `data.tokens` sees plain code. A shell command's folded structure (its pieces, statements and what only connects) is on its call, its script and heredoc bodies code elements of their own.

A page that draws commands its own way reads them with the same helpers the tree is made with: `piecesOf` cuts a folded command (cmdfold's) into its bash and heredoc pieces, `statementsOf` matches the commands a run recorded to its lines, and `attachBefore` and `writtenText` give a heredoc that overwrites a file as a change.

A server converts step by step and caches: `treeContext(document)` once, then `stepToTree(step, index, trajectory, context)` for each step, passed to `toTree` as its `step` option. A step's node changes when its step does, or when what later steps fold onto its calls does (`foldKeyOf`). `TREE_VERSION` changes whenever the output does.

`messageTree(message, { maxBytes })` gives one message of `readMessages` as the same nodes, for a program that sends messages to a page: the prose and code in it are safe hast (below), commands are folded, code has its colors, and a call has its own state and sizes. Its JSON is never larger than `maxBytes`, which is 10,000 at least: what doesn't fit is cut, outputs first, and says how large it was. A message that is still written can be converted again each time it grows; its last code block has no colors until it is done. A call and its result are one node; a `notice` part in a later message names the call it is about (`toolUseId` is that call's `id`). Where words can be a stranger's, run it in a worker with a time limit, and send `plainMessageTree(message, { maxBytes })`, the same nodes as written, when that is over.

`toHast(tree)` turns a whole tree into plain hast for a static page (`hast-util-to-html` makes it HTML), each call a `<details>` fold.

## `<safe-hast>`

```ts
import {
  defineSafeHast,
  type SafeHast,
} from "@assistant-ui/trajectory/safe-hast-element";

const tree: SafeHast = {
  type: "root",
  children: [
    {
      type: "element",
      tagName: "p",
      properties: {},
      children: [{ type: "text", value: "Hello" }],
    },
  ],
};

defineSafeHast();
const node = document.createElement("safe-hast");
node.tree = tree;
document.body.append(node);
```

`SafeHast` is a closed part of [hast](https://github.com/syntax-tree/hast) for words a stranger may have written: paragraphs, headings, lists, tables, quotes, code, emphasis, and links to `http`, `https` and `mailto` addresses, with no raw HTML, picture, style, id or handler. `<safe-hast>` draws one, without a framework. It makes every node by name from that set, never from markup, draws an element it doesn't know as its text, and colors code by its `data.tokens`. Give it a new tree as the text grows: it changes only what differs, so a selection stays. A tree whose `data.written` is true wasn't read as Markdown: the element keeps its line breaks and spaces (`white-space: pre-wrap`). It has no shadow root, so the page's own styles apply.

The transcript below draws its prose with it. A server renders that prose as its text alone, which the element replaces in the browser.

## The transcript in React

```tsx
import { TrajectoryTranscript } from "@assistant-ui/trajectory/react";

<TrajectoryTranscript tree={tree} />;
<TrajectoryTranscript document={document} />;
```

`TrajectoryTranscript` draws a tree made on a server and parses or highlights nothing itself. Given a document instead, it loads `/tree` and Shiki on first use (`preloadTrajectoryTranscript()` loads them early), draws the converted tree, then its code once highlighted. `TrajectoryTreeTranscript` from `@assistant-ui/trajectory/react/tree` takes a tree only and never references the converter, so a bundle that draws trees ships neither the converter nor Shiki. It is styled with Tailwind classes and a shadcn theme's colors: add `@source "../node_modules/@assistant-ui/trajectory/dist";` to the stylesheet.

### Messages in a list of your own

```tsx
import {
  TrajectoryMessage,
  TrajectoryMessages,
  type MessageTree,
} from "@assistant-ui/trajectory/react/tree";

function Conversation({ messages }: { messages: MessageTree[] }) {
  return (
    <TrajectoryMessages messages={messages}>
      <ol>
        {messages.map((message) => (
          <li key={message.id}>
            <TrajectoryMessage message={message} />
          </li>
        ))}
      </ol>
    </TrajectoryMessages>
  );
}
```

For a chat that has its own list, scrolling and bubbles: `messageTree` makes each message where the log is, and `TrajectoryMessage` draws its content, the agent's words at full strength. `TrajectoryMessages` goes around the list and draws nothing itself: it ties a subagent's call to the notifications in later messages. A subagent launched in the background says "in the background" until a notification of it is among the messages, since nothing else says whether it still runs; `TrajectoryTreeTranscript` and `taskState` (`state: "background"`) say the same. A message that is the same object isn't drawn again, a growing one keeps what it has drawn, and one that can't be drawn says so in its own place. That a message is still written, was stopped or lacks parts (`status`, `more`) is yours to show.

## Streaming a run as it grows

```ts
import { claudeCodeFold, foldLines } from "@assistant-ui/trajectory/convert";
import { followTrajectory } from "@assistant-ui/trajectory/stream";
import { writeStatepatch } from "@assistant-ui/trajectory/stream/statewire";
import { createTranscriptSource } from "@assistant-ui/trajectory/tree";

const fold = claudeCodeFold({ path, session });
const read = foldLines(fold, readLine);
const follower = followTrajectory(createTranscriptSource(fold));

let tail = "";
function onChunk(chunk: string | null) {
  const lines = chunk === null ? (tail ? [tail] : []) : (tail + chunk).split("\n");
  tail = chunk === null ? "" : lines.pop()!;
  if (!lines.length) return;
  read(lines);
  writeStatepatch(state, "tree", follower.update());
}
```

Call `onChunk(null)` at the end of the log to flush a final record without a newline. `foldLines` numbers complete lines as they arrive. When the session returns to an earlier branch, it calls `readLine` with each one-based line number to replay the log.

`createTranscriptSource` makes the transcript tree over a fold. It updates earlier calls when a later step carries a task notification or skill instructions. For nodes of your own, give `followTrajectory` the fold as its `source` and your own `step` and `root`.

`followTrajectory` follows a fold: on each `update` it converts only the steps its source says changed, builds the tree over them (every other step keeps its node), and returns the [statepatch](../unist-util-statepatch/README.md) operations from the tree it sent last. The first update mounts the whole tree; after that, a running step's growing text is an append at the string's end, a new call an append at the end of its children, and a finished call's status and output replace only those fields, never the whole step again. Nodes are told apart by their `id`.

`writeStatepatch` writes those operations into a statewire host's state draft at `state[key]`, so clients receive them as the same operations (text appends go through statewire's `append`). A statewire client's state then holds the tree, sharing every node that didn't change, so a renderer that compares by identity redraws only the running step. A client on another transport keeps the tree with `applyStatepatch` from `unist-util-statepatch`.

`statewire` is an optional peer: only `/stream/statewire` imports it, so `/stream` loads without it.
