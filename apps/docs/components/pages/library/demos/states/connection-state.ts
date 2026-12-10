import { states as fixtures } from "@/components/demo/elements/states/connection-state";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  error: "Dropped",
  pending: "Reconnecting",
  success: "Resumed",
});
