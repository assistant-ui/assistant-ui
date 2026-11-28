import type { Registry } from "../schema";
import { elements } from "./elements/_registry";
import { examples } from "./examples/_registry";
import { hooks } from "./hooks/_registry";
import { lib } from "./lib/_registry";
import { ui } from "./ui/_registry";

export const registry = {
  name: "assistant-ui",
  homepage: "https://www.assistant-ui.com",
  items: [...ui, ...elements, ...lib, ...hooks, ...examples],
} satisfies Registry;
