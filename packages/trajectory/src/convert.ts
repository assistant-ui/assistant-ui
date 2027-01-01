// The converters to trajectories, by agent name: what an app that holds agents' raw trace files (Tracelake)
// reads them with. Each converter knows its agent's files: which session a file belongs to, the summary of a log, and
// a session's document.
import { antigravity, antigravityFiles } from "./convert/antigravity.ts";
import type { AgentFiles, Converter } from "./convert/shared.ts";
import { claudeCode, claudeCodeFiles } from "./convert/claude-code.ts";
import { fromTracehub } from "./convert/tracehub.ts";

export * from "./convert/shared.ts";
export { fromOpenCode } from "./convert/opencode.ts";
export { BAKEOFF_NAMESPACE, type BakeoffCommand } from "./convert/bakeoff.ts";
export type {
  TracehubMessage,
  TracehubSession,
  TracehubTurn,
} from "./convert/tracehub.ts";
export { antigravity, claudeCode, fromTracehub };

// Keyed by the AgentFiles' names: reading claudeCode.agent here would keep each converter in a bundle that uses none.
export const converters: Record<string, Converter> = {
  [claudeCodeFiles.agent]: claudeCode,
  [antigravityFiles.agent]: antigravity,
};
/** Each agent's files alone (AgentFiles), by agent name: for a program that never converts a session. */
export const agentFiles: Record<string, AgentFiles> = {
  [claudeCodeFiles.agent]: claudeCodeFiles,
  [antigravityFiles.agent]: antigravityFiles,
};
export {
  sessionDocument as claudeCodeSessionDocument,
  subagentOf as claudeCodeSubagentOf,
} from "./convert/claude-code.ts";
export {
  claudeCodeFold,
  type ClaudeCodeFold,
  type ClaudeCodeFoldOptions,
} from "./convert/claude-code-fold.ts";
export {
  antigravityFold,
  antigravitySessionDocument,
  type AntigravityFoldOptions,
} from "./convert/antigravity.ts";
export {
  codex,
  codexFold,
  codexSessionDocument,
  type CodexFoldOptions,
} from "./convert/codex.ts";
export {
  logFormats,
  readMedia,
  readOutput,
  readMessages,
  type LogEntry,
  type MessagePage,
} from "./convert/read-messages.ts";
export type { Message, MessageCall, MessagePart } from "./convert/message.ts";
export {
  t3code,
  t3codeFold,
  t3codeSessionDocument,
  type T3CodeFoldOptions,
} from "./convert/t3code.ts";
export { readT3CodeMessages } from "./convert/read-t3code-messages.ts";
export { codexStream } from "./convert/codex-stream.ts";
export { aheadOfLog } from "./convert/ahead-of-log.ts";
export { claudeCodeStream } from "./convert/claude-code-stream.ts";
export { codexStart } from "./convert/read-codex.ts";
