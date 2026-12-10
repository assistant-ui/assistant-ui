import { states as fixtures } from "@/components/demo/elements/states/message-queue";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  "no-cancel": "Read only",
});
