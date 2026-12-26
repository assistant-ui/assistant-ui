import { useAuiState } from "@assistant-ui/store";
import type {
  MessagePartState,
  ToolCallMessagePartStatus,
} from "@assistant-ui/core";
import type { ChecklistItemData, ChecklistItemStatus } from "./types";

const resolveChecklistStatus = (
  part: {
    isError?: boolean | undefined;
    result?: unknown;
    interrupt?: unknown;
  },
  status?: ToolCallMessagePartStatus,
): ChecklistItemStatus => {
  if (status?.type === "requires-action") return "running";
  if (status?.type === "incomplete") return "error";
  if (status?.type === "complete") {
    return part.isError ? "error" : "complete";
  }
  if (status?.type === "running") return "running";
  if (part.isError) return "error";
  if (part.result !== undefined) return "complete";
  if (part.interrupt) return "running";
  return "running";
};

// The cap counts UTF-16 code units, so it can land between the two halves of a
// surrogate pair; cutting there would leave a lone surrogate rendered as U+FFFD.
const sliceAtCodePoint = (value: string, cap: number): string => {
  if (value.length <= cap) return value;
  const last = value.charCodeAt(cap - 1);
  const next = value.charCodeAt(cap);
  return value.slice(
    0,
    last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff
      ? cap - 1
      : cap,
  );
};

const truncateDetail = (argsText: string, maxLen = 40): string | undefined => {
  if (!argsText || argsText === "{}") return undefined;
  try {
    const parsed = JSON.parse(argsText);
    const keys = Object.keys(parsed);
    if (keys.length === 0) return undefined;
    const first = `${keys[0]}: ${JSON.stringify(parsed[keys[0]!])}`;
    return first.length > maxLen
      ? `${sliceAtCodePoint(first, maxLen)}...`
      : first;
  } catch {
    return argsText.length > maxLen
      ? `${sliceAtCodePoint(argsText, maxLen)}...`
      : argsText;
  }
};

export const mapToolCallToChecklistItem = (
  part: MessagePartState & { type: "tool-call" },
  formatToolName?: (name: string) => string,
): ChecklistItemData => {
  const detail = truncateDetail(part.argsText);
  return {
    id: part.toolCallId,
    text: formatToolName ? formatToolName(part.toolName) : part.toolName,
    status: resolveChecklistStatus(part, part.status),
    ...(detail !== undefined ? { detail } : undefined),
  };
};

export type UseToolCallChecklistOptions = {
  formatToolName?: ((toolName: string) => string) | undefined;
};

export const useToolCallChecklist = (
  options?: UseToolCallChecklistOptions,
): ChecklistItemData[] => {
  const parts = useAuiState((s) => s.message.parts);

  const toolParts = parts.filter(
    (p): p is MessagePartState & { type: "tool-call" } =>
      p.type === "tool-call",
  );

  const rawItems = toolParts.map((p) =>
    mapToolCallToChecklistItem(p, options?.formatToolName),
  );

  let foundRunning = false;
  return rawItems.map((item) => {
    if (item.status === "running") {
      if (foundRunning) return { ...item, status: "pending" as const };
      foundRunning = true;
    }
    return item;
  });
};
