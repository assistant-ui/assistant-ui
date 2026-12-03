import { states as fixtures } from "@/components/demo/elements/states/mcp-server-panel";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "requires-action": "Needs auth",
  connecting: "Connecting",
  failed: "Failed",
  empty: "Empty",
});
