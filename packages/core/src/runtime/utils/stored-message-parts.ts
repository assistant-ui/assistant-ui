import type { CompleteAttachment } from "../../types/attachment";
import type {
  McpAppMetadata,
  MessageStatus,
  ThreadAssistantMessagePart,
  ThreadMessage,
  ThreadStep,
  ThreadUserMessagePart,
  ToolApprovalAnswer,
  ToolApprovalOption,
  ToolApprovalQuestion,
  ToolApprovalQuestionOption,
  ToolCallMessagePart,
  ToolCallMessagePartMcpMetadata,
} from "../../types/message";
import { isJSONValue, isRecord } from "../../utils/json/is-json";

export const MAX_STORED_MESSAGE_DEPTH = 100;

type StoredPartGuard = (part: Record<string, unknown>) => boolean;

export type StoredMessagePart = Record<string, unknown> & { type: string };

export const parseStoredDate = (value: unknown): Date | null => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== "string" && typeof value !== "number") return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const isStoredMessageRole = (
  value: unknown,
): value is ThreadMessage["role"] =>
  value === "system" || value === "user" || value === "assistant";

type StoredStatusGuard = (status: Record<string, unknown>) => boolean;

const storedMessageStatusGuards = {
  running: () => true,
  "requires-action": (status) => typeof status.reason === "string",
  complete: (status) => typeof status.reason === "string",
  incomplete: (status) =>
    (status.reason === undefined || typeof status.reason === "string") &&
    (status.error === undefined || isJSONValue(status.error)),
} satisfies Record<MessageStatus["type"], StoredStatusGuard>;

const storedMessageStatusGuardsByType: Record<string, StoredStatusGuard> =
  storedMessageStatusGuards;

/**
 * A message's status type selects what a renderer shows, so only the known
 * types may end up on a message. The remaining fields are for each boundary
 * to judge: storage wants JSON, while a converter may hand over an `Error`.
 */
export const hasMessageStatusType = (value: unknown): value is MessageStatus =>
  isRecord(value) &&
  typeof value.type === "string" &&
  Object.hasOwn(storedMessageStatusGuardsByType, value.type);

export const isStoredMessageStatus = (value: unknown): value is MessageStatus =>
  hasMessageStatusType(value) &&
  storedMessageStatusGuardsByType[value.type]!(value) === true;

const parseStoredThreadStep = (value: unknown): ThreadStep | undefined => {
  if (!isRecord(value)) return undefined;
  if (value.messageId !== undefined && typeof value.messageId !== "string") {
    const { messageId: _, ...step } = value;
    return parseStoredThreadStep(step);
  }
  if (value.usage !== undefined && !isRecord(value.usage)) {
    const { usage: _, ...step } = value;
    return step as ThreadStep;
  }
  return value as ThreadStep;
};

export const parseStoredThreadSteps = (value: unknown): ThreadStep[] =>
  Array.isArray(value)
    ? value
        .map(parseStoredThreadStep)
        .filter((step): step is ThreadStep => step !== undefined)
    : [];

type StoredFieldGuard = (value: unknown) => boolean;

const isString = (value: unknown) => typeof value === "string";
const isBoolean = (value: unknown) => typeof value === "boolean";

const isOneOf =
  (...values: readonly string[]): StoredFieldGuard =>
  (value) =>
    typeof value === "string" && values.includes(value);

const isArrayOf =
  (isItem: StoredFieldGuard): StoredFieldGuard =>
  (value) =>
    Array.isArray(value) && value.every((item) => isItem(item));

/** A nullable JSON column stores an unset optional field as `null`. */
const optional =
  (isValid: StoredFieldGuard): StoredFieldGuard =>
  (value) =>
    value == null || isValid(value);

const objectWith =
  (fields: Readonly<Record<string, StoredFieldGuard>>): StoredFieldGuard =>
  (value) =>
    isRecord(value) &&
    Object.entries(fields).every(([key, isValid]) => isValid(value[key]));

const isStoredToolApprovalConfirm = objectWith({
  title: optional(isString),
  description: optional(isString),
});

const isStoredToolApprovalOption = objectWith({
  id: isString,
  kind: isString,
  label: optional(isString),
  description: optional(isString),
  grants: optional(isArrayOf(isString)),
  confirm: optional(
    (value) => isBoolean(value) || isStoredToolApprovalConfirm(value),
  ),
} satisfies Record<keyof ToolApprovalOption, StoredFieldGuard>);

const isStoredToolApprovalQuestion = objectWith({
  id: isString,
  prompt: isString,
  header: optional(isString),
  options: optional(
    isArrayOf(
      objectWith({
        id: isString,
        label: isString,
        description: optional(isString),
      } satisfies Record<keyof ToolApprovalQuestionOption, StoredFieldGuard>),
    ),
  ),
  multiple: optional(isBoolean),
  allowFreeform: optional(isBoolean),
} satisfies Record<keyof ToolApprovalQuestion, StoredFieldGuard>);

const isStoredToolApprovalAnswer = objectWith({
  optionIds: optional(isArrayOf(isString)),
  text: optional(isString),
} satisfies Record<keyof ToolApprovalAnswer, StoredFieldGuard>);

/**
 * Neither the runtime nor the tool UIs check an approval's fields before
 * reading them, so a stored approval is readable only when each field it
 * carries has the type `ToolCallMessagePart["approval"]` declares. A request
 * counts as settled once `approved` or `resolution` is anything but
 * `undefined`, so `null` is not accepted for either.
 */
const isStoredToolApproval = objectWith({
  id: isString,
  prompt: optional(isString),
  display: optional(isOneOf("decision", "select", "text", "questions")),
  allowFreeform: optional(isBoolean),
  dismissible: optional(isBoolean),
  approved: (value) => value === undefined || isBoolean(value),
  reason: optional(isString),
  isAutomatic: optional(isBoolean),
  options: optional(isArrayOf(isStoredToolApprovalOption)),
  optionId: optional(isString),
  text: optional(isString),
  questions: optional(isArrayOf(isStoredToolApprovalQuestion)),
  answers: optional(
    (value) =>
      isRecord(value) && Object.values(value).every(isStoredToolApprovalAnswer),
  ),
  resolution: (value) =>
    value === undefined || isOneOf("cancelled", "expired")(value),
} satisfies Record<
  keyof NonNullable<ToolCallMessagePart["approval"]>,
  StoredFieldGuard
>);

/**
 * The approval is what gates a tool call. Removing an unreadable one would
 * leave the call ungated, so the whole call is unreadable instead. `null`
 * means "no approval"; `withoutInvalidOptionals` removes it.
 */
const hasReadableToolApproval = (part: Record<string, unknown>) =>
  part.approval == null || isStoredToolApproval(part.approval);

const isStoredToolCallMcp = objectWith({
  app: optional(
    objectWith({
      resourceUri: isString,
      mimeType: optional(isString),
      visibility: optional(isArrayOf(isOneOf("model", "app"))),
      serverId: optional(isString),
    } satisfies Record<keyof McpAppMetadata, StoredFieldGuard>),
  ),
} satisfies Record<keyof ToolCallMessagePartMcpMetadata, StoredFieldGuard>);

/**
 * Builds the readability predicate for a persistence boundary. A stored part is
 * readable when it passes the guard for its known type, or when its type is
 * unknown and the boundary can still read it.
 *
 * Unknown types are where the boundaries part: local storage hands its rows to
 * the runtime untouched, so a type written by a newer release still loads,
 * while the aui/v0 decoder converts a `data-` prefix and throws on anything
 * else unknown. Per-type differences ride in `overrides`.
 */
const makeIsStoredMessagePart = (
  overrides: Partial<
    Record<
      (ThreadUserMessagePart | ThreadAssistantMessagePart)["type"],
      StoredPartGuard
    >
  >,
  isReadableUnknownType: (type: string) => boolean,
) => {
  const storedPartGuards = {
    text: (part) => typeof part.text === "string",
    reasoning: (part) =>
      typeof part.text === "string" ||
      typeof part.unstable_summary === "string",
    image: (part) => typeof part.image === "string",
    file: (part) =>
      typeof part.data === "string" && typeof part.mimeType === "string",
    audio: (part) =>
      isRecord(part.audio) &&
      typeof part.audio.data === "string" &&
      typeof part.audio.format === "string",
    data: (part) => typeof part.name === "string",
    source: (part) =>
      typeof part.id === "string" &&
      (part.sourceType === "url"
        ? typeof part.url === "string"
        : part.sourceType === "document" &&
          typeof part.title === "string" &&
          typeof part.mediaType === "string"),
    "generative-ui": (part) => isRecord(part.spec),
    "tool-call": (part) =>
      typeof part.toolCallId === "string" &&
      typeof part.toolName === "string" &&
      isRecord(part.args) &&
      typeof part.argsText === "string" &&
      hasReadableToolApproval(part),
  } satisfies Record<
    (ThreadUserMessagePart | ThreadAssistantMessagePart)["type"],
    StoredPartGuard
  >;
  const guards: Record<string, StoredPartGuard> = {
    ...storedPartGuards,
    ...overrides,
  };

  return (value: unknown): value is StoredMessagePart =>
    isRecord(value) &&
    typeof value.type === "string" &&
    (Object.hasOwn(guards, value.type)
      ? guards[value.type]!(value)
      : isReadableUnknownType(value.type));
};

export const isStoredMessagePart = makeIsStoredMessagePart({}, () => true);

/** Optional fields of known part types, with the values each one accepts. */
const optionalFieldGuards: Record<
  string,
  Readonly<Record<string, (value: unknown) => boolean>>
> = {
  file: {
    filename: isString,
    sourceType: (value) => value === "url" || value === "id",
  },
  image: { filename: isString },
  source: { title: isString, filename: isString },
  "tool-call": {
    // the part guard has already rejected every unreadable approval but `null`
    approval: (value) => value !== null,
    mcp: isStoredToolCallMcp,
  },
};

/**
 * The guards require only the fields a file, image, source or tool-call part
 * needs to render, so an optional field of the wrong type, including `null`
 * from a nullable JSON column, is removed here and the part is kept. Other
 * parts, including unknown extension types, pass through unchanged.
 */
export const withoutInvalidOptionals = <T>(part: T): T => {
  const record = part as Record<string, unknown>;
  const fields =
    typeof record.type === "string" &&
    Object.hasOwn(optionalFieldGuards, record.type)
      ? optionalFieldGuards[record.type]!
      : {};
  const invalid = Object.entries(fields)
    .filter(
      ([key, isValid]) => record[key] !== undefined && !isValid(record[key]),
    )
    .map(([key]) => key);
  if (invalid.length === 0) return part;
  const copy = { ...record };
  for (const key of invalid) delete copy[key];
  return copy as T;
};

/**
 * The aui/v0 decoder dereferences each present field rather than reading only
 * the one it needs, so this boundary checks every field it will touch, while
 * local storage stays no stricter than what the runtime itself writes.
 */
const isStoredAuiV0Part = makeIsStoredMessagePart(
  {
    reasoning: (part) =>
      (part.text === undefined || typeof part.text === "string") &&
      (part.unstable_summary === undefined ||
        typeof part.unstable_summary === "string") &&
      (typeof part.text === "string" ||
        typeof part.unstable_summary === "string"),
    "tool-call": (part) =>
      typeof part.toolCallId === "string" &&
      typeof part.toolName === "string" &&
      (part.args === undefined || isRecord(part.args)) &&
      (part.argsText === undefined || typeof part.argsText === "string") &&
      (part.args !== undefined || part.argsText !== undefined) &&
      hasReadableToolApproval(part),
  },
  (type) => type.startsWith("data-"),
);

const rolePartTypes = {
  user: {
    text: true,
    image: true,
    file: true,
    data: true,
    audio: true,
  } satisfies Record<ThreadUserMessagePart["type"], true>,
  assistant: {
    text: true,
    reasoning: true,
    "tool-call": true,
    source: true,
    file: true,
    image: true,
    data: true,
    "generative-ui": true,
  } satisfies Record<ThreadAssistantMessagePart["type"], true>,
};

/**
 * `fromThreadMessageLike` converts each part through its role's branch and
 * throws on a part that branch does not carry, which would cost the whole
 * stored row. The aui/v0 boundary decodes through that converter, so it filters
 * by role as well as by shape. A part type unknown to this table is left to the
 * boundary predicate, which keeps the `data-` prefixes the converter handles.
 */
export const isStoredAuiV0RolePart = (
  role: ThreadMessage["role"],
  value: unknown,
): value is StoredMessagePart =>
  isStoredAuiV0Part(value) &&
  (role === "system"
    ? value.type === "text"
    : Object.hasOwn(rolePartTypes.assistant, value.type) ||
        Object.hasOwn(rolePartTypes.user, value.type)
      ? Object.hasOwn(rolePartTypes[role], value.type)
      : true);

export const parseStoredAttachment = (
  value: unknown,
  isPart: (value: unknown) => value is StoredMessagePart,
): CompleteAttachment | null => {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.type !== "string" ||
    typeof value.name !== "string" ||
    !isRecord(value.status) ||
    value.status.type !== "complete" ||
    !Array.isArray(value.content)
  ) {
    return null;
  }

  return {
    ...value,
    content: value.content.filter(isPart).map(withoutInvalidOptionals),
  } as CompleteAttachment;
};
