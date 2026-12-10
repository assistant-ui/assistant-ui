import { states as fixtures } from "@/components/demo/elements/states/image";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  generating: "Generating",
  "content-filter": "Blocked",
  error: "Broken link",
});
