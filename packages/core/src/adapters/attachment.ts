import type {
  Attachment,
  PendingAttachment,
  CompleteAttachment,
} from "../types/attachment";
import type {
  FileMessagePart,
  ImageMessagePart,
  ThreadUserMessagePart,
} from "../types/message";
import { generateId } from "../utils/id";

export type AttachmentAdapter = {
  accept: string;
  /** Returns the pending attachment for the file, or an async generator yielding successive states of that one attachment. Every yield must have the same id. */
  add(state: {
    file: File;
  }): Promise<PendingAttachment> | AsyncGenerator<PendingAttachment, void>;
  remove(attachment: Attachment): Promise<void>;
  send(
    attachment: PendingAttachment,
    options?: { signal?: AbortSignal },
  ): Promise<CompleteAttachment>;
};

export class SimpleImageAttachmentAdapter implements AttachmentAdapter {
  public accept = "image/*";

  public async add(state: { file: File }): Promise<PendingAttachment> {
    return {
      id: generateId(),
      type: "image",
      name: state.file.name,
      contentType: state.file.type,
      file: state.file,
      status: { type: "requires-action", reason: "composer-send" },
    };
  }

  public async send(
    attachment: PendingAttachment,
    options?: { signal?: AbortSignal },
  ): Promise<CompleteAttachment> {
    return {
      ...attachment,
      status: { type: "complete" },
      content: [
        {
          type: "image",
          image: await getFileDataURL(attachment.file, options),
          filename: attachment.name,
        },
      ],
    };
  }

  public async remove() {
    // noop
  }
}

export const bytesToBase64 = (bytes: Uint8Array): string => {
  const nodeBuffer = (
    globalThis as {
      Buffer?: {
        from(bytes: Uint8Array): { toString(encoding: string): string };
      };
    }
  ).Buffer;
  if (nodeBuffer) {
    return nodeBuffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

// React Native's AbortSignal polyfill carries no `reason`.
const abortReason = (signal: AbortSignal | undefined): unknown => {
  if (signal?.reason !== undefined) return signal.reason;
  const error = new Error("The attachment read was aborted");
  error.name = "AbortError";
  return error;
};

const throwIfAborted = (signal: AbortSignal | undefined) => {
  if (signal?.aborted) throw abortReason(signal);
};

const readWithFileReader = (
  read: (reader: FileReader) => void,
  signal: AbortSignal | undefined,
) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    const onAbort = () => {
      reader.abort();
      reject(abortReason(signal));
    };
    reader.onload = () => {
      signal?.removeEventListener("abort", onAbort);
      resolve(reader.result as string);
    };
    reader.onerror = (error) => {
      signal?.removeEventListener("abort", onAbort);
      reject(error);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      read(reader);
    } catch (error) {
      signal?.removeEventListener("abort", onAbort);
      reject(error);
    }
  });

// React Native's Blob polyfill has FileReader but not file.text()/arrayBuffer(); Node has
// the reverse. Prefer FileReader when present, falling back to the Blob methods otherwise.
export const getFileDataURL = async (
  file: File,
  options?: { signal?: AbortSignal },
): Promise<string> => {
  const signal = options?.signal;
  throwIfAborted(signal);
  if (typeof FileReader === "undefined") {
    const buffer = await file.arrayBuffer();
    throwIfAborted(signal);
    return `data:${file.type || "application/octet-stream"};base64,${bytesToBase64(new Uint8Array(buffer))}`;
  }
  return readWithFileReader((reader) => reader.readAsDataURL(file), signal);
};

const escapeAttachmentName = (name: string) =>
  name
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

export class SimpleTextAttachmentAdapter implements AttachmentAdapter {
  // Some systems report these files with no type, or .csv as Excel's.
  public accept =
    "text/plain,text/html,text/markdown,text/csv,text/xml,text/json,application/json,text/css,.txt,.html,.md,.csv,.xml,.json,.css";

  public async add(state: { file: File }): Promise<PendingAttachment> {
    return {
      id: generateId(),
      type: "document",
      name: state.file.name,
      contentType: state.file.type,
      file: state.file,
      status: { type: "requires-action", reason: "composer-send" },
    };
  }

  public async send(
    attachment: PendingAttachment,
    options?: { signal?: AbortSignal },
  ): Promise<CompleteAttachment> {
    return {
      ...attachment,
      status: { type: "complete" },
      content: [
        {
          type: "text",
          text: `<attachment name="${escapeAttachmentName(attachment.name)}">\n${await getFileText(attachment.file, options)}\n</attachment>`,
        },
      ],
    };
  }

  public async remove() {
    // noop
  }
}

const getFileText = async (
  file: File,
  options?: { signal?: AbortSignal },
): Promise<string> => {
  const signal = options?.signal;
  throwIfAborted(signal);
  if (typeof FileReader === "undefined") {
    const text = await file.text();
    throwIfAborted(signal);
    return text;
  }
  return readWithFileReader((reader) => reader.readAsText(file), signal);
};

export function attachmentAccept(accept: string | undefined) {
  return accept === undefined ||
    accept.split(",").some((type) => type.trim() === "*/*")
    ? "*"
    : accept;
}

export function fileMatchesAccept(
  file: { name: string; type: string },
  acceptString: string,
) {
  return matchFile(file, acceptString) !== undefined;
}

function matchFile(file: { name: string; type: string }, acceptString: string) {
  if (acceptString === "*") {
    return "match" as const;
  }

  const allowedTypes = acceptString
    .split(",")
    .map((type) => type.trim().toLowerCase());

  const fileName = file.name.toLowerCase();
  const fileMimeType = file.type.split(";", 1)[0]!.trim().toLowerCase();

  let fallback = false;
  for (const type of allowedTypes) {
    if (type === "*/*") {
      fallback = true;
      continue;
    }

    if (type.startsWith(".") && fileName.endsWith(type)) {
      return "extension" as const;
    }

    if (type.includes("/") && type === fileMimeType) {
      return "match" as const;
    }

    if (type.endsWith("/*")) {
      const generalType = type.split("/")[0]!;
      if (fileMimeType.startsWith(`${generalType}/`)) {
        return "match" as const;
      }
    }
  }

  return fallback ? "fallback" : undefined;
}

export function toReceivedFileAttachment(
  id: string,
  file: FileMessagePart,
  imagePart: ImageMessagePart,
  filename = file.filename,
): CompleteAttachment {
  const isImage = file.mimeType.startsWith("image/");
  return {
    id,
    type: isImage ? "image" : "file",
    name: filename ?? "file",
    content: [isImage ? imagePart : file],
    contentType: file.mimeType,
    status: { type: "complete" },
  };
}

export function partToCompleteAttachment(
  part: Exclude<ThreadUserMessagePart, { type: "text" }>,
): CompleteAttachment {
  const id = generateId();

  if (part.type === "image") {
    return {
      id,
      type: "image",
      name: part.filename ?? "image",
      content: [part],
      status: { type: "complete" },
    };
  }

  if (part.type === "file") {
    return {
      id,
      type: "document",
      name: part.filename ?? "document",
      contentType: part.mimeType,
      content: [part],
      status: { type: "complete" },
    };
  }

  if (part.type === "audio") {
    return {
      id,
      type: "audio",
      name: `audio.${part.audio.format}`,
      contentType: `audio/${part.audio.format}`,
      content: [part],
      status: { type: "complete" },
    };
  }

  return {
    id,
    type: "data",
    name: part.name,
    content: [part],
    status: { type: "complete" },
  };
}

export function liftNonTextParts(
  content: readonly ThreadUserMessagePart[],
): CompleteAttachment[] {
  const result: CompleteAttachment[] = [];
  for (const part of content) {
    if (part.type !== "text") {
      result.push(partToCompleteAttachment(part));
    }
  }
  return result;
}

export class CompositeAttachmentAdapter implements AttachmentAdapter {
  private _adapters: AttachmentAdapter[];

  public accept: string;

  constructor(adapters: AttachmentAdapter[]) {
    this._adapters = adapters;

    const wildcardIdx = adapters.findIndex((a) => a.accept === "*");
    if (wildcardIdx !== -1) {
      if (wildcardIdx !== adapters.length - 1)
        throw new Error(
          "A wildcard adapter (handling all files) can only be specified as the last adapter.",
        );

      this.accept = "*";
    } else {
      this.accept = adapters.map((a) => a.accept).join(",");
    }
  }

  private adapterFor(file: { name: string; type: string }) {
    let textByExtension: AttachmentAdapter | undefined;
    let fallback: AttachmentAdapter | undefined;
    for (const adapter of this._adapters) {
      const match = matchFile(file, adapter.accept);
      // A newly supported text suffix should not displace an explicit MIME handler.
      if (
        match === "extension" &&
        adapter instanceof SimpleTextAttachmentAdapter
      ) {
        textByExtension ??= adapter;
        continue;
      }
      if (textByExtension && adapter.accept === "*") return textByExtension;
      if (match === "extension") return adapter;
      if (match === "match") return adapter;
      if (match === "fallback") fallback ??= adapter;
    }
    return textByExtension ?? fallback;
  }

  public add(state: { file: File }) {
    const adapter = this.adapterFor(state.file);
    if (!adapter) throw new Error("No matching adapter found for file");
    return adapter.add(state);
  }

  public async send(
    attachment: PendingAttachment,
    options?: { signal?: AbortSignal },
  ) {
    const adapter = this.adapterFor(attachment.file);
    if (!adapter) throw new Error("No matching adapter found for attachment");
    return adapter.send(attachment, options);
  }

  public async remove(attachment: Attachment) {
    const adapter = this.adapterFor(
      attachment.file ?? {
        name: attachment.name,
        type: attachment.contentType ?? "",
      },
    );
    if (!adapter) throw new Error("No matching adapter found for attachment");
    return adapter.remove(attachment);
  }
}
