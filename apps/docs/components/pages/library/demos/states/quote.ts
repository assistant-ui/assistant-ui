import { states as fixtures } from "@/components/demo/elements/states/quote";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(fixtures, { "composer-quote": "In composer", sent: "Sent" }, [
    "runtime",
  ]),
];
