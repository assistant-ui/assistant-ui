import type { UiLibRegistry } from "../types";

export const registry: UiLibRegistry = {
  sections: [
    {
      label: "Blocks",
      description: "Installs @assistant-ui/trajectory from npm.",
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
