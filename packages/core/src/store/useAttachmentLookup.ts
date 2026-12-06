import type { ClientElement } from "@assistant-ui/store";
import { useShallowStable } from "@assistant-ui/store/internal";
import { StaleLookupError, useClientLookup } from "@assistant-ui/store/client";
import type { Attachment } from "../types/attachment";
import { getAttachmentKeys } from "../utils/getAttachmentKeys";

export const useAttachmentLookup = (
  attachments: readonly Attachment[],
  createElement: (
    key: string,
    attachment: Attachment,
    index: number,
  ) => ClientElement<"attachment">,
) => {
  const lookup = useClientLookup(
    getAttachmentKeys(attachments).map((key, index) =>
      createElement(key, attachments[index]!, index),
    ),
  );

  return {
    state: useShallowStable(lookup.state),
    get: (selector: { id: string } | { index: number }) => {
      if ("index" in selector) return lookup.get(selector);
      const index = attachments.findIndex(
        (attachment) => attachment.id === selector.id,
      );
      if (index === -1) {
        throw new StaleLookupError(
          `useClientLookup: key "${selector.id}" not found (ignore if recovered)`,
          "LOOKUP_KEY_NOT_FOUND",
        );
      }
      return lookup.get({ index });
    },
  };
};
