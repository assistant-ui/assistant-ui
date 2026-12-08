import { states as fixtures } from "@/components/demo/elements/states/image-generation";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  generating: "Generating",
  success: "Done",
  "no-regenerate": "Read only",
});
