import type { ContentPart } from "@ag-ui/client";

type AttachmentLike = {
  name?: string | undefined;
  contentType?: string | undefined;
  content?: readonly unknown[] | undefined;
};

export type ThreadMessageLike = {
  id?: string | undefined;
  role: string;
  content: unknown;
  metadata?: unknown;
  name?: string | undefined;
  toolCallId?: string | undefined;
  error?: string | undefined;
  attachments?: readonly AttachmentLike[] | undefined;
};

export type NormalizedThreadMessageLike = ThreadMessageLike & { id: string };

export type AgUiToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
  encryptedValue?: string;
};

export type AgUiMessage =
  | {
      id: string;
      role: "user";
      content: string | ContentPart[];
      name?: string;
      metadata?: Record<string, unknown>;
    }
  | {
      id: string;
      role: "assistant";
      content: string;
      name?: string;
      toolCalls?: AgUiToolCall[];
      metadata?: Record<string, unknown>;
    }
  | {
      id: string;
      role: "system" | "developer";
      content: string;
      name?: string;
      metadata?: Record<string, unknown>;
    }
  | {
      id: string;
      role: "reasoning";
      content: string;
      encryptedValue?: string;
      metadata?: Record<string, unknown>;
    }
  | {
      id: string;
      role: "tool";
      content: string | ContentPart[];
      toolCallId: string;
      error?: string;
      encryptedValue?: string;
      metadata?: Record<string, unknown>;
    };

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const getString = (record: Record<string, unknown>, key: string) => {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
};
