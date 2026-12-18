import type { UiLibRegistry } from "../types";

export const registry: UiLibRegistry = {
  sections: [
    {
      label: "Blocks",
      description: "Installs with the shared ATIF reader.",
      elements: [
        {
          slug: "transcript",
          title: "Transcript",
          description:
            "Render an ATIF v2.0 coding-agent run as an interactive transcript with inline diffs, shell popovers, and nested subagents.",
          wide: true,
          tall: true,
          flush: true,
        },
      ],
    },
  ],
};
