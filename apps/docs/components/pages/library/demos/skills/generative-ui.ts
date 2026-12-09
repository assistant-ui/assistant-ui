import type { SkillPrompt } from "./skill-demo";

export const generativeUi: readonly SkillPrompt[] = [
  {
    prompt: "Let the model compose UI",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: `npm install @assistant-ui/generative-ui zod
npx assistant-ui@latest add generative-ui`,
      },
      {
        title: "app/toolkit.tsx",
        language: "tsx",
        code: `"use generative";

const generative = new JSONGenerativeUI({
  library: defaultGenerativeUILibrary,
});

export default defineToolkit({
  present: generative.present({ display: "standalone" }),
});`,
      },
    ],
    reply:
      "The model can now compose layouts from the default vocabulary through present. Without sendAutomaticallyWhen, the run stops after it renders.",
  },
  {
    prompt: "Handle clicks in the UI",
    reads: "references/actions.md",
    steps: [
      {
        title: "app/toolkit.tsx",
        language: "tsx",
        code: `const actions = createActionRegistry({
  purchase: async ({ payload }) => {
    await checkout(payload);
  },
});

const generative = new JSONGenerativeUI({
  library: defaultGenerativeUILibrary,
  actions,
});`,
      },
    ],
    reply:
      "A node whose _action has type purchase now calls your handler. An unregistered or malformed action never throws; it resolves to undefined.",
  },
  {
    prompt: "Post the UI to Slack",
    reads: "references/renderers.md",
    steps: [
      {
        title: "lib/slack.ts",
        language: "ts",
        code: `const slack = new WebClient(process.env.SLACK_BOT_TOKEN);

const { blocks, warnings } = toSlackBlocks({
  $type: "Card",
  title: "Order #48213",
  children: [
    { $type: "Text", value: "Shipped, arriving Thursday." },
  ],
});

await slack.chat.postMessage({ channel: "#orders", blocks });`,
      },
    ],
    reply:
      "The same tree now posts to Slack as Block Kit. Conversion is lossy, so read the returned warnings.",
  },
];
