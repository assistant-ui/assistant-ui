import { states as fixtures } from "@/components/demo/elements/states/attachment";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

// These fixtures draw the runtime build; the props-only build only draws attachments already sent.
export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(
    fixtures,
    { uploading: "Uploading", error: "Failed", sent: "Sent" },
    ["runtime"],
  ),
];
