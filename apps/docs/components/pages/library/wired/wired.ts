type Look = { key: string; label: string };

export type WiredDemo = {
  /** The registry item the demo wires up, whose page shows it. */
  element: string;
  /** The demo's file in this folder, without its extension. */
  slug: string;
  /** The element's looks the viewer switches between, the first being the one the demo opens in. */
  looks: readonly [Look, ...Look[]];
};

/**
 * An element's wired demo: the element at work in one small thread, where its
 * other demos show it alone. `wired.test.tsx` fails on an entry with no demo,
 * no source or no element.
 */
export const WIRED_DEMOS: readonly WiredDemo[] = [
  {
    element: "elements-loading-state",
    slug: "loading-state",
    looks: [
      { key: "dots", label: "Dots" },
      { key: "squares", label: "Squares" },
      { key: "rounded", label: "Rounded" },
    ],
  },
  {
    element: "elements-terminal-block",
    slug: "terminal-block",
    looks: [
      { key: "paper", label: "Paper" },
      { key: "ink", label: "Ink" },
    ],
  },
];

/** A wired demo's address under /view. */
export const wiredDemoKey = (slug: string) => `wired/${slug}`;

/** The thread every wired demo is built on, shown with the demo's own source. */
export const WIRED_THREAD_FILE = "wired-thread.tsx";

export const getWiredDemo = (element: string) =>
  WIRED_DEMOS.find((demo) => demo.element === element);

export const WIRED_LOOKS: Record<string, WiredDemo["looks"]> =
  Object.fromEntries(
    WIRED_DEMOS.map((demo) => [wiredDemoKey(demo.slug), demo.looks]),
  );
