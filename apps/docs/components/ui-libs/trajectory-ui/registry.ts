import type { UiLibRegistry } from "../types";

export const registry: UiLibRegistry = {
  sections: [
    {
      label: "Blocks",
      description: "Installs with the shared trajectory reader.",
      elements: [
        {
          slug: "transcript",
          title: "Transcript",
          description:
            "Render a coding-agent trajectory as an interactive transcript with inline diffs, shell popovers, and nested subagents.",
          wide: true,
          tall: true,
          flush: true,
        },
      ],
    },
  ],
};
