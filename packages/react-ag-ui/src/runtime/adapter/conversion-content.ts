import type { ContentPart, PartSource } from "@ag-ui/client";
import type {
  ThreadMessageLike as CoreThreadMessageLike,
  PartProviderMetadata,
} from "@assistant-ui/core";
import {
  normalizeMediaType,
  parseBase64,
  parseDataUrl,
  resolveDeclaredMediaType,
  resolveFilePartSource,
  resolveImageMediaType,
} from "@assistant-ui/core/internal";
import { AG_UI_METADATA_NAMESPACE } from "../types";
import {
  readAgUiNamespace,
  readNamespacedMetadata,
} from "./conversion-metadata";
import {
  type ThreadMessageLike,
  isObject,
  getString,
} from "./conversion-shared";

// AG-UI carries per-item extras in `metadata`; anything else on the item is
// stripped by its schema. The part's own `filename` wins over a key of the
// same name in the bag.
const buildPartMetadata = (
  part: Record<string, unknown>,
  filename?: string | undefined,
) => {
  const metadata = {
    ...readAgUiNamespace(part.providerMetadata),
    ...(filename !== undefined && { filename }),
  };
  return Object.keys(metadata).length > 0 ? metadata : undefined;
};

// The inverse: `filename` lands on the part's own field, everything else the
// item carried goes back into the namespace it came from, so a snapshot echo
// resends what the host attached.
const readPartMetadata = (
  metadata: unknown,
): {
  filename?: string | undefined;
  providerMetadata?: PartProviderMetadata | undefined;
} => {
  if (!isObject(metadata)) return {};
  const { filename: _filename, ...rest } = metadata;
  return {
    filename: getString(metadata, "filename"),
    ...(Object.keys(rest).length > 0 && {
      providerMetadata: {
        [AG_UI_METADATA_NAMESPACE]: rest as PartProviderMetadata[string],
      },
    }),
  };
};

export function extractText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";

  return content
    .filter(
      (part): part is { type: "text"; text: string } =>
        part?.type === "text" && typeof part?.text === "string",
    )
    .map((part) => part.text)
    .join("\n");
}

type MediaInputType = "image" | "audio" | "video" | "document";

function mediaTypeForMime(mimeType: string | undefined): MediaInputType {
  if (mimeType?.startsWith("image/")) return "image";
  if (mimeType?.startsWith("audio/")) return "audio";
  if (mimeType?.startsWith("video/")) return "video";
  return "document";
}

// Build an AG-UI multimodal source from a data URL, raw base64 payload, or an
// http(s) URL. A `url` source may omit the mime type; a `data` source always
// resolves one (falling back to application/octet-stream). An explicit
// `sourceType: "url"` on the part forces the url leg for non-http references,
// and a data URL that is not base64 takes it too, since a `data` source
// carries base64 bytes.
function buildPartSource(
  value: string,
  declaredMimeType: string | undefined,
  sourceType?: string,
): PartSource {
  if (sourceType === "id") {
    return {
      type: "file",
      value,
      ...(declaredMimeType !== undefined && { mimeType: declaredMimeType }),
    };
  }
  const source = resolveFilePartSource({
    data: value,
    mimeType: declaredMimeType ?? "application/octet-stream",
    sourceType,
  });
  if (source.kind === "url") {
    return declaredMimeType !== undefined
      ? { type: "url", value: source.url, mimeType: declaredMimeType }
      : { type: "url", value: source.url };
  }
  return {
    type: "data",
    value: source.data,
    mimeType: source.mimeType,
  };
}

export function toContentPart(
  part: unknown,
  contentType: string | undefined,
): ContentPart | null {
  if (!isObject(part)) return null;
  const type = getString(part, "type");
  const fallbackMimeType = normalizeMediaType(contentType);

  if (type === "text") {
    const text = getString(part, "text");
    if (text === undefined) return null;
    return { type: "text", text };
  }

  if (type === "image") {
    const image = getString(part, "image");
    if (image === undefined) return null;
    const metadata = buildPartMetadata(part, getString(part, "filename"));
    const parsed = parseDataUrl(image);
    const data = parsed?.data ?? parseBase64(image);
    const source: PartSource =
      data !== null
        ? {
            type: "data",
            value: data,
            mimeType: resolveImageMediaType(
              parsed ? image : data,
              fallbackMimeType,
            ),
          }
        : {
            type: "url",
            value: image,
            ...(fallbackMimeType !== undefined && {
              mimeType: fallbackMimeType,
            }),
          };
    return {
      type: "image",
      source,
      ...(metadata && { metadata }),
    };
  }

  if (type === "file") {
    const data = getString(part, "data");
    if (data === undefined) return null;
    const sourceType = getString(part, "sourceType");
    const declaredMimeType = resolveDeclaredMediaType(
      { data, sourceType, mimeType: getString(part, "mimeType") },
      fallbackMimeType,
    );
    const filename = getString(part, "filename");
    const source = buildPartSource(data, declaredMimeType, sourceType);
    const metadata = buildPartMetadata(part, filename);
    switch (mediaTypeForMime(source.mimeType)) {
      case "image":
        return { type: "image", source, ...(metadata && { metadata }) };
      case "audio":
        return { type: "audio", source, ...(metadata && { metadata }) };
      case "video":
        return { type: "video", source, ...(metadata && { metadata }) };
      default:
        return { type: "document", source, ...(metadata && { metadata }) };
    }
  }

  if (type === "audio") {
    const audio = part.audio;
    if (!isObject(audio)) return null;
    const data = getString(audio, "data");
    const format = getString(audio, "format");
    if (data === undefined || format === undefined) return null;
    return {
      type: "audio",
      source: buildPartSource(
        parseDataUrl(data)?.data ?? data,
        `audio/${format}`,
      ),
    };
  }

  return null;
}

type SnapshotAttachment = NonNullable<
  CoreThreadMessageLike["attachments"]
>[number];

const mediaInputTypes = new Set(["image", "audio", "video", "document"]);

function partSourceToString(value: unknown): {
  value: string;
  mimeType?: string;
  isUrl?: boolean;
  isId?: boolean;
} | null {
  if (!isObject(value)) return null;
  const sourceValue = getString(value, "value");
  if (sourceValue === undefined) return null;
  const mimeType = getString(value, "mimeType");
  const type = getString(value, "type");
  if (type === "url") {
    return {
      value: sourceValue,
      isUrl: true,
      ...(mimeType !== undefined && { mimeType }),
    };
  }
  if (type === "file") {
    return {
      value: sourceValue,
      isId: true,
      ...(mimeType !== undefined && { mimeType }),
    };
  }
  if (type === "data") {
    const resolvedMimeType = mimeType ?? "application/octet-stream";
    return {
      value: `data:${resolvedMimeType};base64,${sourceValue}`,
      mimeType: resolvedMimeType,
    };
  }
  return null;
}

// Mirrors @ag-ui/client's BackwardCompatibility_0_0_47 middleware.
function upgradeBinaryInputPart(
  part: Record<string, unknown>,
): Record<string, unknown> | null {
  const mimeType = getString(part, "mimeType");
  if (mimeType === undefined) return null;
  const data = getString(part, "data");
  const url = getString(part, "url");
  const source = data
    ? { type: "data", value: data, mimeType }
    : url
      ? { type: "url", value: url, mimeType }
      : null;
  if (!source) return null;
  const filename = getString(part, "filename");
  return {
    type: mediaTypeForMime(mimeType),
    source,
    ...(filename && { metadata: { filename } }),
  };
}

function normalizeInputPart(
  rawPart: Record<string, unknown>,
): Record<string, unknown> | null {
  return getString(rawPart, "type") === "binary"
    ? upgradeBinaryInputPart(rawPart)
    : rawPart;
}

type ContentSlot<T> = { index: number } & T;

// Text imports as one string and encoded media as attachments, so export
// needs the wire layout to restore the original order: each file source part
// keeps its rank among media, and each text part its position among all kept
// parts unless the text is one non-empty leading part.
export function toUserContentLayout(content: unknown): {
  fileSourceParts: ContentSlot<{ part: Record<string, unknown> }>[];
  textParts: ContentSlot<{ text: string }>[];
} {
  const fileSourceParts: ContentSlot<{ part: Record<string, unknown> }>[] = [];
  const textParts: ContentSlot<{ text: string }>[] = [];
  if (!Array.isArray(content)) return { fileSourceParts, textParts };

  let mediaIndex = 0;
  for (const rawPart of content) {
    if (!isObject(rawPart)) continue;
    if (rawPart.type === "text" && typeof rawPart.text === "string") {
      textParts.push({
        index: textParts.length + mediaIndex,
        text: rawPart.text,
      });
      continue;
    }
    const part = normalizeInputPart(rawPart);
    if (!part || !mediaInputTypes.has(getString(part, "type") ?? "")) continue;
    if (!partSourceToString(part.source)) continue;
    if (isObject(part.source) && part.source.type === "file") {
      fileSourceParts.push({ index: mediaIndex, part });
    }
    mediaIndex++;
  }

  const leadingText =
    textParts.length === 0 ||
    (textParts.length === 1 &&
      textParts[0]!.index === 0 &&
      textParts[0]!.text !== "");
  return { fileSourceParts, textParts: leadingText ? [] : textParts };
}

export function toSnapshotAttachments(content: unknown): SnapshotAttachment[] {
  if (!Array.isArray(content)) return [];

  const attachments: SnapshotAttachment[] = [];
  for (const rawPart of content) {
    if (!isObject(rawPart)) continue;
    const part = normalizeInputPart(rawPart);
    if (!part) continue;
    const type = getString(part, "type");
    if (type === undefined || !mediaInputTypes.has(type)) continue;
    const source = partSourceToString(part.source);
    if (!source) continue;

    const { filename, providerMetadata } = readPartMetadata(part.metadata);
    const id = attachments.length.toString();

    if (type === "image" && !source.isId) {
      attachments.push({
        id,
        type: "image",
        name: filename ?? "image",
        ...(source.mimeType !== undefined && { contentType: source.mimeType }),
        status: { type: "complete" },
        content: [
          {
            type: "image",
            image: source.value,
            ...(filename !== undefined && { filename }),
            ...(providerMetadata && { providerMetadata }),
          },
        ],
      });
      continue;
    }

    const mimeType = source.mimeType ?? "application/octet-stream";
    attachments.push({
      id,
      type: type === "document" ? "document" : "file",
      name: filename ?? "file",
      contentType: mimeType,
      status: { type: "complete" },
      content: [
        {
          type: "file",
          data: source.value,
          mimeType,
          ...(source.isUrl && { sourceType: "url" as const }),
          ...(source.isId && { sourceType: "id" as const }),
          ...(filename !== undefined && { filename }),
          ...(providerMetadata && { providerMetadata }),
        },
      ],
    });
  }
  return attachments;
}

function readContentSlots(
  value: unknown,
): { index: number; entry: Record<string, unknown> }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) =>
    isObject(entry) &&
    typeof entry.index === "number" &&
    Number.isInteger(entry.index) &&
    entry.index >= 0
      ? [{ index: entry.index, entry }]
      : [],
  );
}

export function buildUserContent(
  message: ThreadMessageLike,
): string | ContentPart[] {
  const contentParts = Array.isArray(message.content) ? message.content : [];

  const attachments = message.attachments ?? [];

  const converted: ContentPart[] = [];

  // Promote string-form content to a leading text part so it survives when
  // non-text attachments are present (fromAgUiMessages emits string content).
  if (typeof message.content === "string" && message.content.length > 0) {
    converted.push({ type: "text", text: message.content });
  }

  for (const part of contentParts) {
    const input = toContentPart(part, undefined);
    if (input) converted.push(input);
  }
  for (const attachment of attachments) {
    if (!isObject(attachment)) continue;
    const attachmentContent = attachment.content;
    if (!Array.isArray(attachmentContent)) continue;
    const fallbackMime = getString(attachment, "contentType");
    for (const part of attachmentContent) {
      const input = toContentPart(part, fallbackMime);
      if (input) converted.push(input);
    }
  }

  const namespaced = readNamespacedMetadata(message.metadata);
  const textSlots = readContentSlots(namespaced.textParts).flatMap(
    ({ index, entry }) =>
      typeof entry.text === "string"
        ? [{ index, part: { type: "text" as const, text: entry.text } }]
        : [],
  );
  const mergedText = converted
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("\n");
  const restoresText =
    textSlots.length > 0 &&
    textSlots.map(({ part }) => part.text).join("\n") === mergedText;
  const fileSourceSlots = readContentSlots(namespaced.fileSourceParts).flatMap(
    ({ index, entry: { part } }) =>
      isObject(part) &&
      mediaInputTypes.has(getString(part, "type") ?? "") &&
      isObject(part.source) &&
      part.source.type === "file" &&
      typeof part.source.value === "string"
        ? [{ index, part: part as ContentPart, value: part.source.value }]
        : [],
  );
  const ordered = restoresText
    ? converted.filter((part) => part.type !== "text")
    : converted;
  for (const { index, part, value } of fileSourceSlots.sort(
    (a, b) => a.index - b.index,
  )) {
    // A snapshot also imports the handle as an attachment; the slot replaces
    // it in place to restore fields the attachment cannot hold.
    const attached = ordered.findIndex(
      (contentPart) =>
        contentPart.type !== "text" &&
        contentPart.source.type === "file" &&
        contentPart.source.value === value &&
        !fileSourceSlots.some((slot) => slot.part === contentPart),
    );
    if (attached !== -1) {
      ordered[attached] = part;
      continue;
    }
    const mediaPositions = ordered.flatMap((contentPart, position) =>
      contentPart.type !== "text" ? [position] : [],
    );
    ordered.splice(mediaPositions[index] ?? ordered.length, 0, part);
  }
  if (restoresText) {
    for (const { index, part } of textSlots.sort((a, b) => a.index - b.index)) {
      ordered.splice(Math.min(index, ordered.length), 0, part);
    }
  }

  if (restoresText || ordered.some((part) => part.type !== "text"))
    return ordered;

  // All-text path: collapse to plain string. Join text parts collected from
  // both content and attachments so attachment-sourced text is not dropped.
  if (converted.length === 0) return extractText(message.content);
  return converted
    .filter(
      (part): part is { type: "text"; text: string } => part.type === "text",
    )
    .map((part) => part.text)
    .join("\n");
}

export function isToolContentParts(value: unknown): value is ContentPart[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (part) =>
        isObject(part) &&
        (part.type === "text"
          ? typeof part.text === "string"
          : mediaInputTypes.has(getString(part, "type") ?? "") &&
            isObject(part.source) &&
            typeof part.source.value === "string"),
    )
  );
}
