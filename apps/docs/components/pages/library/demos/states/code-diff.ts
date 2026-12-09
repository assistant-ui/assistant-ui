import { states as fixtures } from "@/components/demo/elements/states/code-diff";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "new-file": "New file",
  "deleted-file": "Deleted file",
  empty: "Empty",
});
