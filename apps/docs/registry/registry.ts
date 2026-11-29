import { blocks } from "./blocks/_registry";
import { demos } from "./demos/_registry";
import type { Registry } from "./schema";

export const registry = {
  name: "assistant-ui",
  homepage: "https://www.assistant-ui.com",
  items: [...blocks, ...demos],
} satisfies Registry;
