import type { Action } from "../types.ts";
import { formatDuration, plural } from "../format.ts";
import {
  agentName,
  argOf,
  capitalize,
  isSendMessage,
  isToolSearch,
  kindOf,
  loadedToolsOf,
  outputOf,
  recipientOf,
  skillNameOf,
  str,
  todosOf,
  toolName,
} from "./action.ts";
import { trajectoryActionSummary } from "./document.ts";
import { changeOf, editsOf, filePathOf, patchPathsOf } from "./file-diff.ts";
import { countLines } from "./markdown.ts";
import type { Meta } from "./nodes.ts";
import { mcpNameOf } from "./scan.ts";

const num = (value: unknown) => (typeof value === "number" ? value : undefined);

/** The tools a `select:A,B` query names; undefined for a keyword search. */
const selectedToolsOf = (query: string | undefined) =>
  query?.startsWith("select:")
    ? query
        .slice("select:".length)
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
    : undefined;

/** macOS's /tmp and /var are /private/tmp and /private/var: one path either way. */
const unprivate = (path: string) =>
  path.replace(/^\/private(?=\/(?:tmp|var)(?:\/|$))/, "");

const relative = (path: string | undefined, cwd: string | undefined) => {
  if (path === undefined || !cwd) return path;
  const [p, c] = [unprivate(path), unprivate(cwd)];
  if (p === c) return ".";
  if (!p.startsWith(c)) return path;
  const rest = p.slice(c.length);
  // A backslash is an ordinary filename character in a POSIX path.
  if (c.startsWith("/")) return rest.startsWith("/") ? rest.slice(1) : path;
  if (/[\\/]$/.test(c)) return rest;
  return /^[\\/]/.test(rest) ? rest.slice(1) : path;
};

interface RowLabel {
  verb: string;
  subject?: string | undefined;
  mono?: boolean;
  /** The subject is one path, spaces and all. */
  path?: boolean;
  meta?: Meta[] | undefined;
}

export function labelOf(
  action: Action,
  cwd: string | undefined,
  agents: ReadonlyMap<string, string>,
): RowLabel {
  const args = action.arguments ?? {};
  const canonical = action.canonical;
  const kind = kindOf(action);
  const path = relative(filePathOf(action), cwd);
  const output = outputOf(action);
  const outputLines = output ? countLines(output) : undefined;
  const meta = (text: string | undefined) =>
    text === undefined ? undefined : [text];
  switch (kind) {
    case "read": {
      const start =
        canonical?.file_read?.line_start ??
        num(args["offset"]) ??
        num(args["StartLine"]);
      const end =
        canonical?.file_read?.line_end ??
        num(args["EndLine"]) ??
        (start !== undefined && num(args["limit"]) !== undefined
          ? start + num(args["limit"])! - 1
          : undefined);
      return {
        verb: toolName(action) === "view_image" ? "View" : "Read",
        subject: path,
        mono: true,
        path: true,
        meta: meta(
          start !== undefined
            ? end !== undefined
              ? `lines ${start}–${end}`
              : `from line ${start}`
            : undefined,
        ),
      };
    }
    case "write": {
      const content = argOf(action, "content", "Content");
      const lines =
        content !== undefined
          ? countLines(content)
          : canonical?.file_write?.lines_added;
      return {
        verb: "Write",
        subject: path,
        mono: true,
        path: true,
        meta: meta(lines === undefined ? undefined : plural(lines, "line")),
      };
    }
    case "edit": {
      const { added, deleted } = changeOf(action);
      const edits = editsOf(action).length;
      const files = patchPathsOf(action);
      return {
        verb: "Edit",
        subject:
          files.length > 1
            ? files.map((file) => relative(file, cwd)).join(", ")
            : path,
        mono: true,
        path: files.length <= 1,
        meta: [
          ...(edits > 1 ? [`${plural(edits, "edit")} `] : []),
          { added, deleted },
        ],
      };
    }
    case "glob":
      return {
        verb: "Glob",
        subject: str(args["pattern"]) ?? canonical?.file_search?.query ?? path,
        mono: true,
        meta: meta(
          outputLines === undefined ? undefined : plural(outputLines, "file"),
        ),
      };
    case "grep": {
      const where = relative(str(args["path"]) ?? str(args["glob"]), cwd);
      const content = args["output_mode"] === "content";
      return {
        verb: "Grep",
        subject:
          str(args["pattern"]) ?? canonical?.file_search?.query ?? undefined,
        mono: true,
        meta:
          where || outputLines !== undefined
            ? [
                ...(where ? ["in ", { path: where }] : []),
                ...(where && outputLines !== undefined ? [" · "] : []),
                ...(outputLines === undefined
                  ? []
                  : [plural(outputLines, content ? "line" : "file")]),
              ]
            : undefined,
      };
    }
    case "list":
      return {
        verb: "List",
        subject: path ?? ".",
        mono: true,
        path: true,
        meta: meta(
          outputLines === undefined
            ? undefined
            : plural(outputLines, "entry", "entries"),
        ),
      };
    case "fetch": {
      const url = canonical?.web_fetch?.url ?? str(args["url"]);
      return {
        verb: "Fetch",
        subject: url?.replace(/^https?:\/\//, ""),
        mono: true,
      };
    }
    case "search": {
      const query = canonical?.search?.query ?? str(args["query"]);
      if (isToolSearch(action)) {
        const loaded = loadedToolsOf(action);
        const selected = selectedToolsOf(query);
        if (selected) {
          return {
            verb: "Load tools",
            subject: selected.join(", "),
            meta: meta(
              loaded === undefined || loaded.length >= selected.length
                ? undefined
                : loaded.length === 0
                  ? "not found"
                  : `${loaded.length} of ${selected.length} loaded`,
            ),
          };
        }
        return {
          verb: "Find tools",
          subject: query === undefined ? undefined : `“${query}”`,
          meta: meta(
            loaded === undefined
              ? undefined
              : loaded.length === 0
                ? "none found"
                : `${loaded.length} loaded`,
          ),
        };
      }
      return {
        verb: toolName(action) === "tool_search" ? "Find tools" : "Search",
        subject: query === undefined ? undefined : `“${query}”`,
      };
    }
    case "todo": {
      const todos = todosOf(action);
      const done = todos.filter((todo) => todo.status === "completed").length;
      return {
        verb: toolName(action) === "update_steps" ? "Steps" : "Todos",
        meta: meta(
          todos.length ? `${done} of ${todos.length} done` : undefined,
        ),
      };
    }
    case "task":
      return {
        verb: "Task",
        subject:
          str(args["description"]) ??
          canonical?.subagent?.agent_name ??
          (
            canonical?.subagent?.prompt ?? argOf(action, "message", "prompt")
          )?.split("\n", 1)[0],
        meta: meta(argOf(action, "subagent_type", "agent_type")),
      };
    case "agents": {
      if (toolName(action) === "listagents") return { verb: "List agents" };
      if (toolName(action) === "taskstop" || toolName(action) === "killshell") {
        const id = argOf(action, "task_id", "shell_id", "id");
        return { verb: "Stop", subject: id ? agentName(id, agents) : "task" };
      }
      const ids = args["ids"] ?? args["targets"];
      const named = Array.isArray(ids)
        ? ids.filter((id): id is string => typeof id === "string")
        : [argOf(action, "id", "target")].filter((id) => id !== undefined);
      const who = named.map((id) => agentName(id, agents));
      return {
        verb:
          toolName(action) === "wait_agent"
            ? "Wait for"
            : toolName(action) === "close_agent"
              ? "Close"
              : "Resume",
        subject: who.length ? who.join(", ") : "agents",
      };
    }
    case "stdin": {
      const chars = str(args["chars"]);
      const session = args["session_id"];
      return chars
        ? {
            verb: "Type",
            subject: JSON.stringify(chars),
            mono: true,
            meta: meta(
              session === undefined ? undefined : `session ${session}`,
            ),
          }
        : {
            verb: "Read terminal",
            meta: meta(
              session === undefined ? undefined : `session ${session}`,
            ),
          };
    }
    case "timer": {
      const seconds = num(args["DurationSeconds"]);
      return {
        verb: "Timer",
        subject: argOf(action, "Prompt", "prompt")?.split("\n", 1)[0],
        meta: meta(
          seconds === undefined ? undefined : formatDuration(seconds * 1000),
        ),
      };
    }
    case "background": {
      const verb = argOf(action, "Action", "action") || "list";
      const task = argOf(action, "TaskId", "task_id")?.split("/").at(-1);
      return verb === "list"
        ? {
            verb: "Background tasks",
            meta: meta(
              outputLines === undefined ? undefined : output.split("\n").at(-1),
            ),
          }
        : {
            verb: verb === "kill" ? "Stop task" : `${capitalize(verb)} task`,
            subject: task,
            mono: true,
          };
    }
    case "ask": {
      const questions = args["questions"];
      const first = Array.isArray(questions)
        ? (questions[0] as Record<string, unknown> | undefined)
        : undefined;
      return {
        verb:
          toolName(action) === "request_permissions" ? "Ask permission" : "Ask",
        subject: (
          str(first?.["question"]) ??
          argOf(action, "question", "reason", "justification")
        )?.split("\n", 1)[0],
        meta: meta(
          Array.isArray(questions) && questions.length > 1
            ? plural(questions.length, "question")
            : undefined,
        ),
      };
    }
    case "skill":
      return {
        verb: "Skill",
        subject: skillNameOf(action),
        mono: true,
        meta: meta(argOf(action, "args")),
      };
    case "mcp": {
      const { server = str(args["server"]), tool = action.name } = mcpNameOf(
        action.name,
      );
      const summary = trajectoryActionSummary(action);
      return {
        verb: `${canonical?.mcp?.server_name ?? server ?? "MCP"} · ${canonical?.mcp?.tool_name ?? tool ?? action.name ?? "tool"}`,
        subject: summary?.split("\n", 1)[0],
      };
    }
    default: {
      if (isSendMessage(action)) {
        const to = recipientOf(action, agents);
        return to
          ? {
              verb: "Message to",
              subject: to,
              meta: meta(str(args["summary"])),
            }
          : {
              verb: str(args["type"]) === "broadcast" ? "Broadcast" : "Message",
            };
      }
      const summary = trajectoryActionSummary(action);
      return {
        verb: action.name ?? "Tool",
        subject: relative(summary, cwd)?.split("\n", 1)[0],
      };
    }
  }
}
