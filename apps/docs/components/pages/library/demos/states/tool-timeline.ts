import { states as fixtures } from "@/components/demo/elements/states/tool-timeline";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  streaming: "Streaming",
  collapsed: "Collapsed",
  "no-changes": "No changes",
});
