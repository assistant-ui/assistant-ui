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
            "A recorded run as a chat: the prompt, then every word, thought, and tool call of the agent on one timeline.",
          wide: true,
          tall: true,
        },
      ],
    },
  ],
};
