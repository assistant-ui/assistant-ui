import { states as fixtures } from "@/components/demo/elements/states/thread-list";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

// These fixtures draw the runtime list; the props-only list takes the threads it is given.
export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(fixtures, { loading: "Loading", empty: "Empty" }, [
    "runtime",
  ]),
];
