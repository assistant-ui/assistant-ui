import type { ThreadMessage } from "../../types/message";

export type TitleGenerationAdapter = {
  generateTitle(messages: readonly ThreadMessage[]): Promise<string>;
};

const MAX_TITLE_LENGTH = 50;
const TITLE_PREFIX_LENGTH = 47;

/** Cuts the prefix without leaving half of a surrogate pair behind, which would render as U+FFFD. */
const truncate = (text: string) => {
  let end = TITLE_PREFIX_LENGTH;
  const code = text.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) end -= 1;
  return `${text.slice(0, end)}...`;
};

export const createSimpleTitleAdapter = (): TitleGenerationAdapter => {
  return {
    async generateTitle(messages) {
      const firstUserMessage = messages.find((m) => m.role === "user");
      if (!firstUserMessage) return "New Thread";

      const textPart = firstUserMessage.content.find((p) => p.type === "text");
      if (!textPart || textPart.type !== "text") return "New Thread";

      const text = textPart.text.trim();
      return text.length > MAX_TITLE_LENGTH ? truncate(text) : text;
    },
  };
};
