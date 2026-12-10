import { states as fixtures } from "@/components/demo/elements/states/timeline";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  streaming: "Streaming",
  complete: "All past",
  upcoming: "All upcoming",
});
