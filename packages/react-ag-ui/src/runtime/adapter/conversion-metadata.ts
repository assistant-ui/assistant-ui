import type {
  ThreadMessageLike as CoreThreadMessageLike,
  PartProviderMetadata,
} from "@assistant-ui/core";
import type { ReadonlyJSONObject } from "assistant-stream/utils";
import {
  AG_UI_METADATA_NAMESPACE,
  type AgUiOpaqueReasoning,
  type AgUiInterrupt,
} from "../types";
import { isObject, getString } from "./conversion-shared";

export function toAgUiWireMetadata(
  metadata: unknown,
): Record<string, unknown> | undefined {
  return isObject(metadata) ? { ...metadata } : undefined;
}

export function agUiWireMessageId(message: {
  readonly id: string;
  readonly metadata?: unknown;
}): string {
  const { metadata } = message;
  if (!isObject(metadata) || !isObject(metadata.custom)) return message.id;
  const namespaced = metadata.custom[AG_UI_METADATA_NAMESPACE];
  return isObject(namespaced) &&
    typeof namespaced.messageId === "string" &&
    namespaced.messageId.trim()
    ? namespaced.messageId
    : message.id;
}

function readLegacyAgUiNamespace(metadata: unknown): Record<string, unknown> {
  if (!isObject(metadata) || !isObject(metadata.custom)) return {};
  const namespaced = metadata.custom[AG_UI_METADATA_NAMESPACE];
  if (!isObject(namespaced)) return {};
  return {
    ...("interrupts" in namespaced
      ? { interrupts: namespaced.interrupts }
      : {}),
    ...(typeof namespaced.messageId === "string"
      ? { messageId: namespaced.messageId }
      : {}),
  };
}

function withoutPersistedStatusMetadata(
  wire: Record<string, unknown>,
): Record<string, unknown> {
  if (!isObject(wire.custom)) return wire;
  const namespaced = wire.custom[AG_UI_METADATA_NAMESPACE];
  if (
    !isObject(namespaced) ||
    (!("interrupts" in namespaced) && !("pendingToolCallIds" in namespaced))
  )
    return wire;

  const {
    interrupts: _interrupts,
    pendingToolCallIds: _pendingToolCallIds,
    ...remainingNamespace
  } = namespaced;
  const { [AG_UI_METADATA_NAMESPACE]: _namespace, ...remainingCustom } =
    wire.custom;
  if (Object.keys(remainingNamespace).length > 0) {
    remainingCustom[AG_UI_METADATA_NAMESPACE] = remainingNamespace;
  }
  const { custom: _custom, ...remainingWire } = wire;
  return Object.keys(remainingCustom).length > 0
    ? { ...remainingWire, custom: remainingCustom }
    : remainingWire;
}

export function toSnapshotCustom(
  metadata: unknown,
  state: Record<string, unknown> = {},
): Record<string, unknown> {
  const wire = withoutPersistedStatusMetadata(
    toAgUiWireMetadata(metadata) ?? {},
  );
  const needsWireSlot =
    isObject(metadata) &&
    (Object.keys(metadata).length === 0 || AG_UI_METADATA_NAMESPACE in wire);
  const namespaced = {
    ...readLegacyAgUiNamespace(metadata),
    ...(readPersistedPendingToolCallIds(metadata) !== undefined
      ? { pendingToolCallIds: readPersistedPendingToolCallIds(metadata) }
      : {}),
    ...state,
    ...(needsWireSlot ? { messageMetadata: wire } : {}),
  };
  return {
    ...wire,
    ...(Object.keys(namespaced).length > 0
      ? { [AG_UI_METADATA_NAMESPACE]: namespaced }
      : {}),
  };
}

function toAgUiMessageMetadata(
  metadata: unknown,
): Record<string, unknown> | undefined {
  const custom = readCustomMetadata(metadata);
  const namespaced = readNamespacedMetadata(metadata);
  if (isObject(namespaced.messageMetadata)) {
    return { ...namespaced.messageMetadata };
  }
  const { [AG_UI_METADATA_NAMESPACE]: _state, ...wire } = custom;
  return Object.keys(wire).length > 0 ? wire : undefined;
}

export function withAgUiMessageMetadata(metadata: unknown): {
  metadata?: Record<string, unknown>;
} {
  const messageMetadata = toAgUiMessageMetadata(metadata);
  return messageMetadata !== undefined ? { metadata: messageMetadata } : {};
}

export function withAgUiPartMessageMetadata(
  providerMetadata: PartProviderMetadata | undefined,
  messageMetadata: Record<string, unknown> | undefined,
): PartProviderMetadata {
  if (!messageMetadata) return providerMetadata ?? {};

  const existing = providerMetadata ?? {};
  const namespaced = isObject(existing[AG_UI_METADATA_NAMESPACE])
    ? existing[AG_UI_METADATA_NAMESPACE]
    : {};
  const previousMessageMetadata = isObject(namespaced.messageMetadata)
    ? namespaced.messageMetadata
    : {};
  return {
    ...existing,
    [AG_UI_METADATA_NAMESPACE]: {
      ...namespaced,
      messageMetadata: {
        ...previousMessageMetadata,
        ...messageMetadata,
      } as ReadonlyJSONObject,
    },
  };
}

export function readAgUiPartMessageMetadata(
  providerMetadata: unknown,
): Record<string, unknown> | undefined {
  const namespaced = readAgUiNamespace(providerMetadata);
  return namespaced && isObject(namespaced.messageMetadata)
    ? toAgUiWireMetadata(namespaced.messageMetadata)
    : undefined;
}

export const readAgUiNamespace = (providerMetadata: unknown) => {
  if (!isObject(providerMetadata)) return undefined;
  const namespaced = providerMetadata[AG_UI_METADATA_NAMESPACE];
  return isObject(namespaced) ? namespaced : undefined;
};

/**
 * The opaque values a backend asks to get back with a tool call: the call's
 * own (`ToolCall.encryptedValue`) and its result's (the tool message's).
 */
export type AgUiToolCallEncryptedValues = {
  encryptedValue?: string | undefined;
  resultEncryptedValue?: string | undefined;
};

export const readAgUiToolCallEncryptedValues = (
  providerMetadata: unknown,
): AgUiToolCallEncryptedValues => {
  const namespaced = readAgUiNamespace(providerMetadata);
  if (!namespaced) return {};
  return {
    encryptedValue: getString(namespaced, "encryptedValue"),
    resultEncryptedValue: getString(namespaced, "resultEncryptedValue"),
  };
};

export function withAgUiToolCallEncryptedValues(
  providerMetadata: PartProviderMetadata | undefined,
  values: AgUiToolCallEncryptedValues,
): PartProviderMetadata | undefined {
  const defined: Record<string, string> = {};
  for (const [key, value] of Object.entries(values))
    if (value !== undefined) defined[key] = value;
  if (Object.keys(defined).length === 0) return providerMetadata;
  const existing = providerMetadata ?? {};
  const namespaced = isObject(existing[AG_UI_METADATA_NAMESPACE])
    ? existing[AG_UI_METADATA_NAMESPACE]
    : {};
  return {
    ...existing,
    [AG_UI_METADATA_NAMESPACE]: { ...namespaced, ...defined },
  };
}

export const readAgUiReasoningMeta = (providerMetadata: unknown) => {
  const namespaced = readAgUiNamespace(providerMetadata);
  if (!namespaced) return {};
  return {
    encryptedValue: getString(namespaced, "encryptedValue"),
    reasoningId: getString(namespaced, "reasoningId"),
    messageMetadata: toAgUiWireMetadata(namespaced.messageMetadata),
  };
};

function validateInterrupts(value: unknown): AgUiInterrupt[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const valid = value.filter(
    (entry): entry is AgUiInterrupt =>
      isObject(entry) &&
      typeof entry.id === "string" &&
      typeof entry.reason === "string",
  );
  return valid.length > 0 ? valid : undefined;
}

export function readPersistedInterrupts(
  metadata: unknown,
): AgUiInterrupt[] | undefined {
  if (!isObject(metadata)) return undefined;
  const custom = metadata.custom;
  if (!isObject(custom)) return undefined;
  const namespaced = custom[AG_UI_METADATA_NAMESPACE];
  if (!isObject(namespaced)) return undefined;
  return validateInterrupts(namespaced.interrupts);
}

export function readPersistedPendingToolCallIds(
  metadata: unknown,
): string[] | undefined {
  const value = readNamespacedMetadata(metadata).pendingToolCallIds;
  return Array.isArray(value) &&
    value.length > 0 &&
    value.every((id): id is string => typeof id === "string")
    ? value
    : undefined;
}

export function readOpaqueReasoning(metadata: unknown): AgUiOpaqueReasoning[] {
  if (!isObject(metadata)) return [];
  const custom = metadata.custom;
  if (!isObject(custom)) return [];
  const namespaced = custom[AG_UI_METADATA_NAMESPACE];
  if (!isObject(namespaced)) return [];
  const entries = namespaced.opaqueReasoning;
  if (!Array.isArray(entries)) return [];
  return entries.flatMap((entry) => {
    if (!isObject(entry)) return [];
    const id = getString(entry, "id");
    const encryptedValue = getString(entry, "encryptedValue");
    if (!id?.trim() || !encryptedValue?.trim()) return [];
    const metadata = toAgUiWireMetadata(entry.metadata);
    return [
      {
        id,
        encryptedValue,
        ...(metadata ? { metadata } : {}),
        ...(entry.after === true
          ? { after: true }
          : typeof entry.index === "number" &&
              Number.isInteger(entry.index) &&
              entry.index >= 0
            ? { index: entry.index }
            : {}),
        ...(entry.opensStep === true ? { opensStep: true } : {}),
      },
    ];
  });
}

export function withOpaqueReasoning(
  message: CoreThreadMessageLike,
  opaqueReasoning: AgUiOpaqueReasoning[],
): CoreThreadMessageLike {
  const metadata = isObject(message.metadata) ? message.metadata : {};
  const custom = isObject(metadata.custom) ? metadata.custom : {};
  const namespaced = isObject(custom[AG_UI_METADATA_NAMESPACE])
    ? (custom[AG_UI_METADATA_NAMESPACE] as Record<string, unknown>)
    : {};
  return {
    ...message,
    metadata: {
      ...metadata,
      custom: {
        ...custom,
        [AG_UI_METADATA_NAMESPACE]: { ...namespaced, opaqueReasoning },
      },
    },
  } as CoreThreadMessageLike;
}

export function readCustomMetadata(metadata: unknown): Record<string, unknown> {
  if (!isObject(metadata) || !isObject(metadata.custom)) return {};
  return metadata.custom;
}

export function readNamespacedMetadata(
  metadata: unknown,
): Record<string, unknown> {
  const namespaced = readCustomMetadata(metadata)[AG_UI_METADATA_NAMESPACE];
  return isObject(namespaced) ? namespaced : {};
}

export function withPendingToolCallIds(
  metadata: CoreThreadMessageLike["metadata"],
  ids: ReadonlySet<string>,
): CoreThreadMessageLike["metadata"] {
  return {
    ...(isObject(metadata) ? metadata : {}),
    custom: {
      ...readCustomMetadata(metadata),
      [AG_UI_METADATA_NAMESPACE]: {
        ...readNamespacedMetadata(metadata),
        pendingToolCallIds: [...ids],
      },
    },
  };
}
