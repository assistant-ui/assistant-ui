import { blocks } from "./blocks/_registry";
import { demos } from "./demos/_registry";
import type { Registry } from "./schema";
import { skills } from "./skills/_registry";
import { ui } from "./ui/_registry";

export const registry = {
  name: "assistant-ui",
  homepage: "https://www.assistant-ui.com",
  items: [...ui, ...blocks, ...demos, ...skills],
} satisfies Registry;
