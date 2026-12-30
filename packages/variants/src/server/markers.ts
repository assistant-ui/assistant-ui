import { tokenize } from "./tokens";

export const MARKER_TAG = "@variants-note";

export type NotePayload = { note: string; hint?: string | undefined };

export type SourceNote = NotePayload & {
  id: string;
  ts: string;
  group: string;
  /** Unset for a note on the whole group. */
  variant: string | undefined;
  line: number;
};

type Tag = {
  kind: "group" | "variant";
  id: string | undefined;
  start: number;
  /** Offset just after the opening tag's `>`. */
  end: number;
  selfClosing: boolean;
  /** For a variant, the id of the group it belongs to. */
  group: string | undefined;
};

export const encodePayload = (payload: NotePayload): string =>
  Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");

export const decodePayload = (value: string): NotePayload | undefined => {
  try {
    const parsed = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    ) as unknown;
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof (parsed as NotePayload).note !== "string"
    )
      return undefined;
    const { note, hint } = parsed as NotePayload;
    return typeof hint === "string" ? { note, hint } : { note };
  } catch {
    return undefined;
  }
};

export const newNoteId = () =>
  `n-${Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("")}`;

const MARKER = new RegExp(
  `\\{/\\* ${MARKER_TAG} id="(n-[0-9a-f]{8})" ts="([^"]*)" text="([A-Za-z0-9_-]*)" \\*/\\}`,
  "y",
);

export const formatMarker = (id: string, ts: string, payload: NotePayload) =>
  `{/* ${MARKER_TAG} id="${id}" ts="${ts}" text="${encodePayload(payload)}" */}`;

type Marker = {
  id: string;
  ts: string;
  text: string;
  owner: Tag | undefined;
  /** Offset of the marker's `{`. */
  start: number;
  /** Offset just after the marker's `}`. */
  end: number;
};

export const scanSource = (source: string, mdx = false) => {
  const tags: Tag[] = [];
  const stack: Tag[] = [];
  const markers: Marker[] = [];
  for (const token of tokenize(source, mdx)) {
    if (token.kind === "comment") {
      MARKER.lastIndex = token.start - 1;
      const match = MARKER.exec(source);
      if (match) {
        markers.push({
          id: match[1]!,
          ts: match[2]!,
          text: match[3]!,
          owner: stack.at(-1),
          start: match.index,
          end: MARKER.lastIndex,
        });
      }
      continue;
    }
    if (token.name !== "Variants" && token.name !== "Variant") continue;
    const kind = token.name === "Variants" ? "group" : "variant";
    if (token.kind === "close") {
      const open = stack.findLastIndex((tag) => tag.kind === kind);
      if (open >= 0) stack.length = open;
      continue;
    }
    const tag: Tag = {
      kind,
      id: token.id,
      start: token.start,
      end: token.end,
      selfClosing: token.selfClosing,
      group:
        kind === "variant"
          ? stack.findLast((tag) => tag.kind === "group")?.id
          : undefined,
    };
    tags.push(tag);
    if (!token.selfClosing) stack.push(tag);
  }
  return { tags, markers };
};

export const scanGroup = (source: string, groupId: string, mdx = false) => {
  const { tags, markers } = scanSource(source, mdx);
  const groups = tags.filter(
    (tag) => tag.kind === "group" && tag.id === groupId,
  );
  return { source, mdx, groupId, groups, tags, markers };
};

export type GroupScan = ReturnType<typeof scanGroup>;

const lineOf = (source: string, offset: number) =>
  source.slice(0, offset).split("\n").length;

const readNote = (source: string, marker: Marker): SourceNote | undefined => {
  const { owner, id, ts, text, start } = marker;
  if (!owner || owner.id === undefined) return undefined;
  const payload = decodePayload(text);
  if (!payload) return undefined;
  return {
    ...payload,
    id,
    ts,
    group: owner.kind === "group" ? owner.id : (owner.group ?? ""),
    variant: owner.kind === "variant" ? owner.id : undefined,
    line: lineOf(source, start),
  };
};

type NoteError = { ok: false; status: number; error: string };

// Detached markers still reserve their IDs even though they are hidden from the list.
const lookupMarker = (markers: Marker[], id: string) => {
  const matches = markers.filter((marker) => marker.id === id);
  if (matches.length > 1)
    return {
      ok: false,
      status: 409,
      error: `duplicate note id ${id}`,
    } as const;
  return { ok: true, marker: matches[0] } as const;
};

export type InsertResult =
  | { ok: true; source: string; id: string; line: number }
  | NoteError;

/**
 * Inserts a note marker as the first child of `<Variant id=variant>` (or of
 * `<Variants id=group>` for a group note). A self-closing `<Variant />`
 * gains a closing tag so the marker has somewhere to go.
 */
export const insertNote = (
  { source, mdx, groupId, groups, tags, markers }: GroupScan,
  variant: string | undefined,
  payload: NotePayload,
  stamp?: { id: string; ts: string },
): InsertResult => {
  const id = stamp?.id ?? newNoteId();
  const match = lookupMarker(markers, id);
  if (!match.ok) return match;
  if (match.marker) {
    const existing = readNote(source, match.marker);
    if (!stamp || !existing)
      return {
        ok: false,
        status: 409,
        error: `note id ${id} is already in use`,
      };
    if (existing.group !== groupId)
      return {
        ok: false,
        status: 409,
        error: `note id ${id} already belongs to another group`,
      };
    return { ok: true, source, id: existing.id, line: existing.line };
  }

  if (groups.length !== 1)
    return {
      ok: false,
      status: groups.length ? 409 : 404,
      error: groups.length
        ? `<Variants id="${groupId}"> appears ${groups.length} times in one file`
        : `<Variants id="${groupId}"> not found`,
    };
  const tag =
    variant === undefined
      ? groups[0]!
      : tags.find(
          (item) =>
            item.kind === "variant" &&
            item.group === groupId &&
            item.id === variant,
        );
  if (!tag)
    return {
      ok: false,
      status: 404,
      error: `<Variant id="${variant}"> not found in group "${groupId}"`,
    };
  if (tag.selfClosing && tag.kind === "group")
    return {
      ok: false,
      status: 422,
      error: "self-closing <Variants> has no children",
    };
  const marker = formatMarker(
    id,
    stamp?.ts ?? new Date().toISOString(),
    payload,
  );
  const lineStart = source.lastIndexOf("\n", tag.start - 1) + 1;
  const prefix = source.slice(lineStart, tag.start);
  const indent = /^[ \t]*/.exec(prefix)![0];
  const inline =
    mdx &&
    (prefix !== indent || !/^[ \t]*(?:\r?\n|$)/.test(source.slice(tag.end)));
  const firstBreak = source.indexOf("\n");
  const eol = firstBreak > 0 && source[firstBreak - 1] === "\r" ? "\r\n" : "\n";
  const inner = inline ? "" : `${eol}${indent}  `;
  let next: string;
  let markerOffset: number;
  if (tag.selfClosing) {
    const slash = source.lastIndexOf("/", tag.end - 1);
    const open = `${source.slice(tag.start, slash).trimEnd()}>`;
    const closing = inline ? "" : `${eol}${indent}`;
    const replacement = `${open}${inner}${marker}${closing}</Variant>`;
    next = source.slice(0, tag.start) + replacement + source.slice(tag.end);
    markerOffset = tag.start + open.length + inner.length;
  } else {
    next = source.slice(0, tag.end) + inner + marker + source.slice(tag.end);
    markerOffset = tag.end + inner.length;
  }
  return {
    ok: true,
    source: next,
    id,
    line: lineOf(next, markerOffset),
  };
};

/** Removes the marker with `id`, together with the line break it was inserted with. */
export const deleteNote = (
  { source, groupId, markers }: GroupScan,
  id: string,
): { ok: true; source: string } | NoteError => {
  const match = lookupMarker(markers, id);
  if (!match.ok) return match;
  const marker = match.marker;
  if (!marker || readNote(source, marker)?.group !== groupId)
    return { ok: false, status: 404, error: "note not found" };
  let start = marker.start;
  while (start > 0 && (source[start - 1] === " " || source[start - 1] === "\t"))
    start--;
  if (source[start - 1] === "\n") {
    start--;
    if (source[start - 1] === "\r") start--;
  }
  return {
    ok: true,
    source: source.slice(0, start) + source.slice(marker.end),
  };
};

/** Notes in `source`, attributed to the `<Variant>` or `<Variants>` they sit in. */
export const listNotes = (source: string, mdx = false): SourceNote[] => {
  const notes: SourceNote[] = [];
  for (const marker of scanSource(source, mdx).markers) {
    const note = readNote(source, marker);
    if (note) notes.push(note);
  }
  return notes;
};
