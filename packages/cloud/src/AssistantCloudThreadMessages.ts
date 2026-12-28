import type { ReadonlyJSONObject } from "assistant-stream/utils";
import type { AssistantCloudAPI } from "./AssistantCloudAPI";
import {
  readCloudArray,
  readCloudBoolean,
  readCloudEnum,
  readCloudInteger,
  readCloudJSONObject,
  readCloudNullableString,
  readCloudNumber,
  readCloudPositiveNumber,
  readCloudRecord,
  readCloudString,
  readCloudTimestamp,
} from "./cloudResponse";

export type CloudMessage = {
  id: string;
  parent_id: string | null;
  height: number;
  created_at: Date;
  updated_at: Date;
  format: "aui/v0" | string;
  content: ReadonlyJSONObject;
  external_id?: string | null | undefined;
  /**
   * Present only on the message the thread's running lease is bound to.
   * Servers before v0.2.12 also report a message's latest ended lease.
   */
  run?: CloudMessageRun | undefined;
};

export type CloudMessageRun = {
  /** A lease runs until its holder ends it, or six hours without a beat. */
  status: "running" | "ended";
  /** Time since the lease's last heartbeat, measured by the server when it listed the message. */
  last_heartbeat_ms_ago: number;
  /** How often the holder beats. Absent from Assistant Cloud before v0.2.13. */
  heartbeat_interval_ms?: number | undefined;
};

/** A thread's running lease, as a message list reports it. */
export type CloudThreadRun = {
  status: "running";
  /** The reply the run has stored, or null before its first write. */
  message_id: string | null;
  /** The message the run answers. */
  parent_id: string | null;
  /** Time since the lease's last heartbeat or write, measured by the server when it listed the thread. */
  last_heartbeat_ms_ago: number;
  /** How often the holder beats. Absent from Assistant Cloud before v0.2.13. */
  heartbeat_interval_ms?: number | undefined;
};

/**
 * How long a run may go quiet before a reader shows it as stale: `staleAfter`,
 * or two and a half beats when the server reports a longer interval, so one
 * missed beat never reads as a dead holder.
 */
export const runStaleAfterMs = (
  staleAfter: number,
  heartbeatIntervalMs: number | undefined,
): number => Math.max(staleAfter, (heartbeatIntervalMs ?? 0) * 2.5);

/** A run lease the server granted. */
export type CloudRunLease = {
  lease_id: string;
  heartbeat_interval_ms: number;
};

export type AssistantCloudThreadMessageListQuery = {
  format?: string | undefined;
  limit?: number | undefined;
  after?: string | undefined;
};

const MESSAGE_PAGE_SIZE = 200;

type AssistantCloudThreadMessageListResponse = {
  messages: CloudMessage[];
  /** The thread's running lease, or null when it has none. */
  run?: CloudThreadRun | null | undefined;
  /**
   * Whether the thread holds messages past this page. A page can end early,
   * before its `limit`, so page on while this is true. Absent from servers
   * that predate it.
   */
  has_more?: boolean;
  /** The `after` cursor for the next page while `has_more`. */
  next_cursor?: string | null;
};

/** The paging fields of a message list response, when the server sends them. */
export const decodeCloudMessagePaging = (
  response: Record<string, unknown>,
): { has_more?: boolean; next_cursor?: string | null } => ({
  ...(response.has_more !== undefined
    ? { has_more: readCloudBoolean(response.has_more, "has_more") }
    : undefined),
  ...(response.next_cursor !== undefined
    ? {
        next_cursor: readCloudNullableString(
          response.next_cursor,
          "next_cursor",
        ),
      }
    : undefined),
});

type AssistantCloudThreadMessageCreateBody = {
  parent_id: string | null;
  format: "aui/v0" | string;
  content: ReadonlyJSONObject;
  external_id?: string | undefined;
  parent_external_id?: string | undefined;
  /** Opens a run lease on the stored message in the same request. */
  open_run?: true | undefined;
  /** Writes the message with `external_id` as the holder of this lease. */
  lease_id?: string | undefined;
};

type AssistantCloudMessageCreateResponse = {
  message_id: string;
  /** Set when `open_run` opened a lease. */
  run?: CloudRunLease | undefined;
};

type AssistantCloudThreadMessageUpdateBody = {
  content: ReadonlyJSONObject;
  /** Writes as the holder of this run lease, which renews it. */
  lease_id?: string | undefined;
};

const RUN_STATUSES = ["running", "ended"] as const;

const decodeCloudMessageRun = (
  value: unknown,
  field: string,
): CloudMessageRun | undefined => {
  if (value === undefined || value === null) return undefined;
  const run = readCloudRecord(value, field);
  return {
    status: readCloudEnum(run.status, `${field}.status`, RUN_STATUSES),
    last_heartbeat_ms_ago: readCloudNumber(
      run.last_heartbeat_ms_ago,
      `${field}.last_heartbeat_ms_ago`,
    ),
    ...(run.heartbeat_interval_ms !== undefined
      ? {
          heartbeat_interval_ms: readCloudPositiveNumber(
            run.heartbeat_interval_ms,
            `${field}.heartbeat_interval_ms`,
          ),
        }
      : undefined),
  };
};

export const decodeCloudThreadRun = (value: unknown): CloudThreadRun | null => {
  if (value === null || value === undefined) return null;
  const run = readCloudRecord(value, "run");
  return {
    status: readCloudEnum(run.status, "run.status", ["running"] as const),
    message_id: readCloudNullableString(run.message_id, "run.message_id"),
    parent_id: readCloudNullableString(run.parent_id, "run.parent_id"),
    last_heartbeat_ms_ago: readCloudNumber(
      run.last_heartbeat_ms_ago,
      "run.last_heartbeat_ms_ago",
    ),
    ...(run.heartbeat_interval_ms !== undefined
      ? {
          heartbeat_interval_ms: readCloudPositiveNumber(
            run.heartbeat_interval_ms,
            "run.heartbeat_interval_ms",
          ),
        }
      : undefined),
  };
};

/** Reads the lease fields of a response that granted or renewed one. */
export const decodeCloudRunLease = (
  response: Record<string, unknown>,
): CloudRunLease => ({
  lease_id: readCloudString(response.lease_id, "lease_id"),
  heartbeat_interval_ms: readCloudNumber(
    response.heartbeat_interval_ms,
    "heartbeat_interval_ms",
  ),
});

const MESSAGE_FEEDBACK_TYPES = ["positive", "negative"] as const;

export type AssistantCloudThreadMessageFeedbackBody = {
  type: "positive" | "negative";
  comment?: string;
};

export type AssistantCloudThreadMessageFeedbackResponse = {
  feedback_id: string;
  type: "positive" | "negative";
  comment?: string | null;
};

export const decodeCloudMessage = (
  value: unknown,
  field: string,
): CloudMessage => {
  const message = readCloudRecord(value, field);
  return {
    id: readCloudString(message.id, `${field}.id`),
    parent_id: readCloudNullableString(message.parent_id, `${field}.parent_id`),
    height: readCloudInteger(message.height, `${field}.height`),
    created_at: readCloudTimestamp(message.created_at, `${field}.created_at`),
    updated_at: readCloudTimestamp(message.updated_at, `${field}.updated_at`),
    format: readCloudString(message.format, `${field}.format`),
    content: readCloudJSONObject(message.content, `${field}.content`),
    external_id: readCloudNullableString(
      message.external_id ?? null,
      `${field}.external_id`,
    ),
    ...(message.run !== undefined && message.run !== null
      ? { run: decodeCloudMessageRun(message.run, `${field}.run`) }
      : undefined),
  };
};

/** Pages through a thread's messages in server order, calling only the client's `list`. */
export async function* listThreadMessagePages(
  client: Pick<AssistantCloudThreadMessages, "list">,
  threadId: string,
  format?: string,
): AsyncGenerator<
  AssistantCloudThreadMessageListResponse & { readAt: number },
  void
> {
  const seen = new Set<string>();
  let after: string | undefined;
  while (true) {
    const page = await client.list(threadId, {
      ...(format ? { format } : undefined),
      limit: MESSAGE_PAGE_SIZE,
      ...(after ? { after } : undefined),
    });
    const readAt = Date.now();
    const fresh = page.messages.filter((row) => !seen.has(row.id));
    for (const row of fresh) seen.add(row.id);
    // An unresolvable cursor can make the server replay an earlier page.
    const replayed = page.messages.length > 0 && fresh.length === 0;
    const last = page.messages.at(-1)?.id;
    const hasMore = page.has_more ?? page.messages.length >= MESSAGE_PAGE_SIZE;
    const next = page.has_more === true ? (page.next_cursor ?? last) : last;
    yield { ...page, messages: fresh, readAt };
    if (replayed || !hasMore || next === undefined || next === after) return;
    after = next;
  }
}

export class AssistantCloudThreadMessages {
  private cloud: AssistantCloudAPI;

  constructor(cloud: AssistantCloudAPI) {
    this.cloud = cloud;
  }

  public async list(
    threadId: string,
    query?: AssistantCloudThreadMessageListQuery,
  ): Promise<AssistantCloudThreadMessageListResponse> {
    const response = readCloudRecord(
      await this.cloud.makeRequest(
        `/threads/${encodeURIComponent(threadId)}/messages`,
        { query },
      ),
      "thread message list response",
    );
    const messages = readCloudArray(response.messages, "messages");

    return {
      messages: messages.map((message, index) =>
        decodeCloudMessage(message, `messages[${index}]`),
      ),
      run: decodeCloudThreadRun(response.run),
      ...decodeCloudMessagePaging(response),
    };
  }

  public listPages(threadId: string, format?: string) {
    return listThreadMessagePages(this, threadId, format);
  }

  public async create(
    threadId: string,
    body: AssistantCloudThreadMessageCreateBody,
  ): Promise<AssistantCloudMessageCreateResponse> {
    const response = readCloudRecord(
      await this.cloud.makeRequest(
        `/threads/${encodeURIComponent(threadId)}/messages`,
        {
          method: "POST",
          body: {
            parent_id: body.parent_id,
            format: body.format,
            content: body.content,
            ...(body.external_id !== undefined
              ? { external_id: body.external_id }
              : undefined),
            ...(body.parent_external_id !== undefined
              ? { parent_external_id: body.parent_external_id }
              : undefined),
            ...(body.open_run ? { open_run: true } : undefined),
            ...(body.lease_id !== undefined
              ? { lease_id: body.lease_id }
              : undefined),
          },
        },
      ),
      "thread message create response",
    );

    return {
      message_id: readCloudString(response.message_id, "message_id"),
      ...(response.lease_id !== undefined
        ? { run: decodeCloudRunLease(response) }
        : undefined),
    };
  }

  public async update(
    threadId: string,
    messageId: string,
    body: AssistantCloudThreadMessageUpdateBody,
  ): Promise<void> {
    return this.cloud.makeRequest(
      `/threads/${encodeURIComponent(threadId)}/messages/${encodeURIComponent(messageId)}`,
      { method: "PUT", body },
    );
  }

  public async delete(threadId: string, messageIds: string[]): Promise<void> {
    return this.cloud.makeRequest(
      `/threads/${encodeURIComponent(threadId)}/messages`,
      { method: "DELETE", body: { message_ids: messageIds } },
    );
  }

  public async feedback(
    threadId: string,
    messageId: string,
    body: AssistantCloudThreadMessageFeedbackBody,
  ): Promise<AssistantCloudThreadMessageFeedbackResponse> {
    const comment = body.comment?.trim();
    const response = readCloudRecord(
      await this.cloud.makeRequest(
        `/threads/${encodeURIComponent(threadId)}/messages/${encodeURIComponent(messageId)}/feedback`,
        {
          method: "POST",
          body: {
            type: body.type,
            ...(comment ? { comment } : undefined),
          },
        },
      ),
      "thread message feedback response",
    );

    return {
      feedback_id: readCloudString(response.feedback_id, "feedback_id"),
      type: readCloudEnum(response.type, "type", MESSAGE_FEEDBACK_TYPES),
      ...("comment" in response
        ? { comment: readCloudNullableString(response.comment, "comment") }
        : undefined),
    };
  }
}
