import { states as fixtures } from "@/components/demo/elements/states/image-gallery";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  error: "Broken image",
});
