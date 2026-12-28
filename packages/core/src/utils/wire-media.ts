import type {
  FileMessagePart,
  Unstable_AudioMessagePart,
} from "../types/message";
import {
  dataUrlMediaType,
  isParsableUrl,
  normalizeMediaType,
  parseDataUrl,
  parseDataUrlHeader,
  resolveFilePartSource,
} from "./data-url";
import { detectImageMediaType } from "./image-media-type";

/**
 * The media type to declare for an `ImageMessagePart`, which carries none of
 * its own: an attachment's content type, then the payload's data URL
 * declaration, then its leading bytes, then `image/png`.
 *
 * The floor cannot be a wildcard. `image/*` is rejected outright by the AI SDK
 * for a url source and whenever inline bytes fail to sniff, so it fails exactly
 * where a fallback is needed.
 */
export function resolveImageMediaType(
  image: string,
  contentType?: string | undefined,
): string {
  const declaredContentType = normalizeMediaType(contentType);
  if (
    declaredContentType?.startsWith("image/") &&
    !declaredContentType.includes("*")
  ) {
    return declaredContentType;
  }

  const declared = dataUrlMediaType(image);
  if (declared?.startsWith("image/") && !declared.includes("*")) {
    return declared;
  }

  // Read through a data URL envelope too, so a generic one such as
  // `application/octet-stream` does not mask the format. A url of any other
  // scheme has no local bytes to read.
  const parsed = parseDataUrl(image);
  const payload = parsed?.data ?? (isParsableUrl(image) ? undefined : image);
  if (payload !== undefined) {
    const sniffed = detectImageMediaType(payload);
    if (sniffed) return sniffed;
  }

  return "image/png";
}

/** An opaque file id can look like a data URL but carries no media declaration. */
export function resolveDeclaredMediaType(
  part: {
    data: string;
    mimeType?: string | undefined;
    sourceType?: string | undefined;
  },
  contentType?: string | undefined,
): string | undefined {
  return (
    normalizeMediaType(part.mimeType) ??
    (part.sourceType === "id"
      ? undefined
      : parseDataUrlHeader(part.data)?.mediaType) ??
    normalizeMediaType(contentType)
  );
}

/**
 * With a raw payload the supplied type is its declaration. With a file part
 * the attachment type is a fallback after the part and its data URL.
 */
export function resolveFileMediaType(
  file: string | FileMessagePart,
  mediaType?: string | undefined,
): string {
  const part =
    typeof file === "string" ? { data: file, mimeType: mediaType } : file;
  const declared = resolveDeclaredMediaType(part, mediaType);
  if (declared) return declared;
  return (
    (typeof file === "string" || file.sourceType !== "id"
      ? dataUrlMediaType(part.data)
      : undefined) ?? "application/octet-stream"
  );
}

/**
 * A payload placed into a wire field that is contractually a url.
 *
 * Two hazards drive this. A consumer may hand the value to an unguarded
 * `new URL()`, so a payload that is not a url has to be wrapped; and a data
 * URL's own media type wins over a separately declared one downstream, so a
 * base64 envelope that disagrees with `mediaType` or omits one is rebuilt
 * around the same bytes. A media-less percent-encoded data URL is stamped with
 * its resolved type without changing its payload. A declaration padded with
 * whitespace is rebuilt trimmed, because a URL consumer percent-encodes the
 * padding into the type it reads. A base64 data URL whose
 * payload carries percent escapes is rebuilt around the decoded bytes, because
 * downstream consumers pass the payload to providers without decoding it.
 * Everything else passes through byte for byte, including an explicitly
 * declared percent-encoded data URL whose declaration is authoritative for the
 * bytes it carries.
 */
export function toMediaWireUrl(payload: string, mediaType: string): string {
  const header = parseDataUrlHeader(payload);
  if (header) {
    const parsed = parseDataUrl(payload, "");
    if (parsed && parsed.mimeType !== mediaType) {
      return `data:${mediaType};base64,${parsed.data}`;
    }
    const declared = header.declaration;
    const type = header.mediaType ? declared.trim() : mediaType;
    const data = payload.slice(header.prefix.length);
    if (declared !== type) {
      return `data:${type}${header.parameters},${parsed?.data ?? data}`;
    }
    return parsed && parsed.data !== data
      ? header.prefix + parsed.data
      : payload;
  }

  if (isParsableUrl(payload)) return payload;
  return `data:${mediaType};base64,${payload}`;
}

export function resolveAudioWireSource(
  audio: Unstable_AudioMessagePart["audio"],
) {
  const mediaType = `audio/${audio.format}`;
  const source = resolveFilePartSource({
    data: audio.data,
    mimeType: mediaType,
  });
  return {
    mediaType,
    url:
      source.kind === "url"
        ? source.url
        : `data:${mediaType};base64,${source.data}`,
  };
}
