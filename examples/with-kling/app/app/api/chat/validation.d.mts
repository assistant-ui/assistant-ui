export function isAllowedRequestContext(req: Request): boolean;

export type ChatToolDefinition = {
  description?: string;
  parameters: Record<string, unknown>;
  providerOptions?: Record<string, unknown>;
};

export type ParsedChatRequestPayload = {
  messages: unknown[];
  system?: string;
  tools?: Record<string, ChatToolDefinition>;
};

export function parseChatRequestPayload(
  rawBody: unknown,
):
  | { ok: true; data: ParsedChatRequestPayload }
  | { ok: false; error: string };
