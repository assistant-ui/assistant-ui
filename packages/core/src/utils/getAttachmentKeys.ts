type IdentifiedAttachment = { readonly id: string };

const identities = new WeakMap<IdentifiedAttachment, number>();
let nextIdentity = 0;

export const getAttachmentKeys = (
  attachments: readonly IdentifiedAttachment[],
): string[] => {
  const counts = new Map<string, number>();
  for (const { id } of attachments) counts.set(id, (counts.get(id) ?? 0) + 1);

  const occurrences = new Map<IdentifiedAttachment, number>();
  return attachments.map((attachment) => {
    if (counts.get(attachment.id) === 1) return `attachment:${attachment.id}`;

    let identity = identities.get(attachment);
    if (identity === undefined) {
      identity = nextIdentity++;
      identities.set(attachment, identity);
    }
    const occurrence = occurrences.get(attachment) ?? 0;
    occurrences.set(attachment, occurrence + 1);
    return `attachment@${identity}:${occurrence}`;
  });
};
