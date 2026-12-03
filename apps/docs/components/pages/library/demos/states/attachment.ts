import { states as fixtures } from "@/components/demo/elements/states/attachment";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

// The props-only build draws attachments already sent, so it has no upload states.
export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(
    fixtures,
    { uploading: "Uploading", error: "Failed", sent: "Sent" },
    ["runtime"],
  ),
];
