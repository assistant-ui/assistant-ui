import { textPrefixEnd } from "../../utils/textPrefixEnd";
import type { ThreadMessage } from "../../types/message";

export type TitleGenerationAdapter = {
  generateTitle(messages: readonly ThreadMessage[]): Promise<string>;
};

const MAX_TITLE_LENGTH = 50;
const TITLE_PREFIX_LENGTH = 47;

export const createSimpleTitleAdapter = (): TitleGenerationAdapter => {
  return {
    async generateTitle(messages) {
      const firstUserMessage = messages.find((m) => m.role === "user");
      if (!firstUserMessage) return "New Thread";

      const textPart = firstUserMessage.content.find((p) => p.type === "text");
      if (!textPart || textPart.type !== "text") return "New Thread";

      const text = textPart.text.trim();
      return text.length > MAX_TITLE_LENGTH
        ? `${text.slice(0, textPrefixEnd(text, TITLE_PREFIX_LENGTH))}...`
        : text;
    },
  };
};
