import type { Attachment } from "../../types/attachment";

const draftAttachments = new WeakMap<
  readonly Attachment[],
  readonly Attachment[]
>();

export const getDraftAttachments = (attachments: readonly Attachment[]) => {
  const cached = draftAttachments.get(attachments);
  if (cached) return cached;

  const seen = new Set<Attachment>();
  let distinct: Attachment[] | undefined;
  attachments.forEach((attachment, index) => {
    if (seen.has(attachment)) {
      distinct ??= [...attachments];
      distinct[index] = { ...attachment };
    } else {
      seen.add(attachment);
    }
  });
  if (distinct) draftAttachments.set(attachments, distinct);
  return distinct ?? attachments;
};

export const mergeDraftText = (returned: string, current: string) =>
  [returned, current].filter(Boolean).join("\n");

export const mergeDraftAttachments = (
  returned: readonly Attachment[],
  current: readonly Attachment[],
  detached: boolean,
) => {
  if (detached) return [...returned, ...current];

  const byId = new Map(
    returned.map((attachment) => [attachment.id, attachment]),
  );
  return current.map((attachment) => byId.get(attachment.id) ?? attachment);
};

export const matchInTransit = <
  T extends { readonly known: ReadonlySet<string> },
>(
  entries: readonly T[],
  messageKeys: (entry: T) => readonly string[] | undefined,
  isEligible: (entry: T, key: string) => boolean = () => true,
) => {
  const claimed = new Set<string>();
  const landed = new Set<T>();
  for (const entry of entries) {
    const keys = messageKeys(entry);
    if (keys === undefined) continue;
    // The host appends the send's message after the ones already present, so
    // only a key past the last known one can be its echo; prepended history
    // sits before them and must not land a send still waiting for its own.
    let lastKnownIndex = -1;
    for (let index = 0; index < keys.length; index++) {
      if (entry.known.has(keys[index]!)) lastKnownIndex = index;
    }
    let key: string | undefined;
    for (let index = lastKnownIndex + 1; index < keys.length; index++) {
      const candidate = keys[index]!;
      if (
        !entry.known.has(candidate) &&
        !claimed.has(candidate) &&
        isEligible(entry, candidate)
      ) {
        key = candidate;
        break;
      }
    }
    if (key === undefined) continue;
    claimed.add(key);
    landed.add(entry);
  }
  return { landed, claimed };
};

export const retainInTransit = <
  T extends { readonly known: ReadonlySet<string> },
>(
  entries: readonly T[],
  match: { landed: ReadonlySet<T>; claimed: ReadonlySet<string> },
): T[] =>
  entries
    .filter((entry) => !match.landed.has(entry))
    .map((entry) => ({
      ...entry,
      known: new Set([...entry.known, ...match.claimed]),
    }));
