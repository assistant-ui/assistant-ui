import type { AssistantStreamChunk } from "../AssistantStreamChunk";
import type {
  AssistantMessage,
  AssistantMessagePart,
  TextPart,
  ReasoningPart,
  SourcePart,
  FilePart,
  DataPart,
} from "../utils/types";
import {
  createToolCallPart,
  createToolCallUpdater,
  type ToolCallChunk,
} from "./tool-call-part";

const contentAlias: PropertyDescriptor = {
  get(this: AssistantMessage) {
    return this.parts;
  },
  enumerable: true,
  configurable: true,
};

/**
 * Defines the deprecated `content` alias with one shared getter, because a
 * getter written in an object literal puts every message in V8's dictionary
 * mode. Own keys beyond the type, which a caller's `initialMessage` may carry,
 * are copied after the known ones.
 */
export const withParts = (
  message: Omit<AssistantMessage, "parts" | "content">,
  parts: AssistantMessage["parts"],
): AssistantMessage => {
  const next = {
    role: message.role,
    status: message.status,
    parts,
  } as AssistantMessage;
  Object.defineProperty(next, "content", contentAlias);
  next.metadata = message.metadata;
  for (const key in message) {
    if (!Object.hasOwn(next, key) && Object.hasOwn(message, key)) {
      Object.defineProperty(next, key, {
        value: message[key as keyof typeof message],
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
  }
  const symbols = Object.getOwnPropertySymbols(message);
  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i]!;
    if (Object.prototype.propertyIsEnumerable.call(message, symbol)) {
      (next as Record<PropertyKey, unknown>)[symbol] = (
        message as Record<PropertyKey, unknown>
      )[symbol];
    }
  }
  return next;
};

const appendPart = (
  message: AssistantMessage,
  part: AssistantMessagePart,
): AssistantMessage => withParts(message, [...message.parts, part]);

export type WarnOnce = (key: string, message: string) => void;

export const handlePartStart = (
  message: AssistantMessage,
  chunk: AssistantStreamChunk & { readonly type: "part-start" },
  warnOnce: WarnOnce,
): AssistantMessage => {
  const partInit = chunk.part;
  if (partInit.type === "text" || partInit.type === "reasoning") {
    const newTextPart: TextPart | ReasoningPart = {
      type: partInit.type,
      text: "",
      status: { type: "running" },
      ...(partInit.providerMetadata != null && {
        providerMetadata: partInit.providerMetadata,
      }),
      ...(partInit.type === "reasoning" &&
      partInit.unstable_summary !== undefined
        ? { unstable_summary: partInit.unstable_summary }
        : undefined),
      ...(partInit.type === "reasoning"
        ? { timing: { startedAt: Date.now() } }
        : undefined),
      ...(partInit.parentId && { parentId: partInit.parentId }),
    };
    return appendPart(message, newTextPart);
  } else if (partInit.type === "tool-call") {
    return appendPart(message, createToolCallPart(partInit));
  } else if (partInit.type === "source") {
    const newSourcePart: SourcePart =
      partInit.sourceType === "document"
        ? {
            type: "source",
            sourceType: "document",
            id: partInit.id,
            title: partInit.title,
            mediaType: partInit.mediaType ?? "application/octet-stream",
            ...(partInit.filename
              ? { filename: partInit.filename }
              : undefined),
            ...(partInit.parentId && { parentId: partInit.parentId }),
          }
        : {
            type: "source",
            sourceType: partInit.sourceType,
            id: partInit.id,
            url: partInit.url,
            ...(partInit.title ? { title: partInit.title } : undefined),
            ...(partInit.parentId && { parentId: partInit.parentId }),
          };
    return appendPart(message, newSourcePart);
  } else if (partInit.type === "file") {
    const newFilePart: FilePart = {
      type: "file",
      mimeType: partInit.mimeType,
      data: partInit.data,
      ...(partInit.parentId && { parentId: partInit.parentId }),
    };
    return appendPart(message, newFilePart);
  } else if (partInit.type === "data") {
    const newDataPart: DataPart = {
      type: "data",
      name: partInit.name,
      data: partInit.data,
      ...(partInit.parentId && { parentId: partInit.parentId }),
    };
    return appendPart(message, newDataPart);
  } else {
    const unsupportedType = String((partInit as { type?: unknown }).type);
    warnOnce(
      `unsupported-part-start:${unsupportedType}`,
      `Unsupported part-start type ${unsupportedType}: inserting an empty reasoning part to preserve part indices`,
    );
    // reasoning rather than a data sentinel: auiV0Encode rejects data parts, so a data placeholder would fail cloud persistence
    const placeholderPart: ReasoningPart = {
      type: "reasoning",
      text: "",
      status: { type: "running" },
    };
    return appendPart(message, placeholderPart);
  }
};

const finishPart = (
  part: AssistantMessagePart,
  chunk: AssistantStreamChunk & { type: "part-finish" },
) => {
  if (part.type === "tool-call" && part.isPreliminary) return part;
  const status = { type: "complete", reason: "unknown" } as const;
  const providerMetadata =
    (part.type === "text" || part.type === "reasoning") &&
    chunk.providerMetadata != null
      ? { providerMetadata: chunk.providerMetadata }
      : {};
  if (part.type === "reasoning" && part.timing !== undefined) {
    return {
      ...part,
      ...providerMetadata,
      status,
      timing: {
        ...part.timing,
        completedAt: part.timing.completedAt ?? Date.now(),
      },
    };
  }
  return {
    ...part,
    ...providerMetadata,
    status,
  };
};

type PartUpdate =
  | ToolCallChunk
  | (AssistantStreamChunk & { type: "part-finish" });

export const createPartUpdater = (warnOnce: WarnOnce) => {
  const updateToolCall = createToolCallUpdater(warnOnce);
  const foldPart = (
    part: AssistantMessagePart,
    chunk: PartUpdate,
  ): AssistantMessagePart => {
    if (chunk.type === "part-finish") return finishPart(part, chunk);
    if (part.type === "tool-call") return updateToolCall(part, chunk);
    if (chunk.type === "text-delta") {
      if (part.type === "text" || part.type === "reasoning") {
        return {
          ...part,
          text: part.text + chunk.textDelta,
          ...(chunk.providerMetadata != null && {
            providerMetadata: chunk.providerMetadata,
          }),
        };
      }
      warnOnce(
        "wrong-part:text-delta",
        "Dropped text-delta chunk: part is neither text nor tool-call",
      );
    } else {
      warnOnce(
        `wrong-part:${chunk.type}`,
        `Dropped ${chunk.type} chunk: part is not a tool-call`,
      );
    }
    return part;
  };

  return (message: AssistantMessage, chunk: PartUpdate): AssistantMessage => {
    const part =
      chunk.path.length === 1 ? message.parts[chunk.path[0]!] : undefined;
    if (part === undefined) {
      warnOnce(
        `no-part:${chunk.type}`,
        `Dropped ${chunk.type} chunk: no part at path [${chunk.path.join(", ")}]`,
      );
      return message;
    }

    const partIndex = chunk.path[0]!;
    const updatedPart = foldPart(part, chunk);
    if (updatedPart === part) return message;
    const parts = message.parts.slice();
    parts[partIndex] = updatedPart;
    return withParts(message, parts);
  };
};
