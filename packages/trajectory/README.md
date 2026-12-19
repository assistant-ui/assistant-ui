# `@assistant-ui/trajectory`

> This package is private and not published to npm. Its API can change, and the package can be removed, without notice.

The trajectory format: what a coding agent did in a run, as sessions, trajectories and their steps, with a parser and converters from agents' own logs.

The format is inspired by [ATIF](https://github.com/harbor-framework/harbor/pull/4134), the Agent Trajectory Interchange Format of the Harbor framework, and shares its document shape.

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

`files` maps each of a session's files, by its path in the agent's store, to its text. `converters` holds the converters by agent name (Claude Code and Antigravity), and `codex` and `fromTracehub` (a TraceHub upload) are exported beside them.

Each log converter is a fold that reads a line at a time (`claudeCodeFold`, `codexFold`, `antigravityFold`), so a reader following a log as it grows gets the document `convert` gives for the same lines. Converters write schema version `trajectory-v1`.
