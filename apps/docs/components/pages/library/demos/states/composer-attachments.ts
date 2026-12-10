import { states as fixtures } from "@/components/demo/elements/states/composer-attachments";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  uploading: "Uploading",
  error: "Failed",
});
