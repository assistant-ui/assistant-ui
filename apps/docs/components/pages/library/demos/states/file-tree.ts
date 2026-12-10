import { states as fixtures } from "@/components/demo/elements/states/file-tree";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  streaming: "Streaming",
  empty: "Empty",
});
