import { states as fixtures } from "@/components/demo/elements/states/stopped-run";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "No output",
  limit: "Token limit",
});
