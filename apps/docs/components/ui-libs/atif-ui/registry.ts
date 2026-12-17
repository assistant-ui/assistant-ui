import type { UiLibRegistry } from "../types";

export const registry: UiLibRegistry = {
  sections: [
    {
      label: "Blocks",
      description: "Each installs on its own over the shared ATIF reader.",
      elements: [
        {
          slug: "transcript",
          title: "Transcript",
          description:
            "A recorded run as a chat: the prompt, then every word, thought, and tool call of the agent on one timeline.",
          wide: true,
          tall: true,
        },
        {
          slug: "trace",
          title: "Trace",
          description:
            "Any agent's recorded run, turn by turn, with its tool calls and subagents.",
          wide: true,
        },
        {
          slug: "trace-header",
          title: "Trace header",
          description:
            "A recorded run at a glance: its models, tokens, cost, and duration.",
          wide: true,
        },
        {
          slug: "waterfall",
          title: "Waterfall",
          description:
            "A recorded run on one time axis, turn by turn, with every model and tool call.",
          wide: true,
        },
      ],
    },
  ],
};
