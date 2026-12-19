// The converters to ATIF v2.0 (whose types are atif-ui's), by agent name: what an app that holds agents' raw trace files (Tracelake)
// reads them with. Each converter knows its agent's files: which session a file belongs to, the summary of a log, and
// a session's document.
import { antigravity, antigravityFiles } from "./antigravity.ts";
import type { AgentFiles, Converter } from "./atif.ts";
import { claudeCode, claudeCodeFiles } from "./claude-code.ts";
import { fromTracehub } from "./tracehub.ts";

export * from "./atif.ts";
export { BAKEOFF_NAMESPACE, type BakeoffCommand } from "./bakeoff.ts";
export type {
  TracehubMessage,
  TracehubSession,
  TracehubTurn,
} from "./tracehub.ts";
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
} from "./claude-code.ts";
export {
  claudeCodeFold,
  type ClaudeCodeFold,
  type ClaudeCodeFoldOptions,
} from "./claude-code-fold.ts";
export {
  antigravityFold,
  antigravitySessionDocument,
  type AntigravityFoldOptions,
} from "./antigravity.ts";
export {
  codex,
  codexFold,
  codexSessionDocument,
  type CodexFoldOptions,
} from "./codex.ts";
