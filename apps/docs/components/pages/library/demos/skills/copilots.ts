import type { SkillPrompt } from "./skill-demo";

export const copilots: readonly SkillPrompt[] = [
  {
    prompt: "Tell it what page I'm on",
    reads: "references/model-context.md",
    steps: [
      {
        title: "components/page-context.tsx",
        language: "tsx",
        code: `import { useAssistantContext } from "@assistant-ui/react";

function PageContext() {
  useAssistantContext({
    getContext: () => \`Current page: \${window.location.href}\`,
  });
  return null;
}`,
      },
    ],
    reply:
      "The current URL is now read fresh each time the model context is read. The hook must run inside AssistantRuntimeProvider.",
  },
  {
    prompt: "Let it see my button",
    reads: "references/visible.md",
    steps: [
      {
        title: "components/button.tsx",
        language: "tsx",
        code: `import { makeAssistantVisible } from "@assistant-ui/react";

const Button = ({ onClick, children }) => (
  <button onClick={onClick}>{children}</button>
);

const ReadableButton = makeAssistantVisible(Button);`,
      },
    ],
    reply:
      "The assistant can now read the button's rendered HTML. It is read-only; pass { clickable: true } to let it click.",
  },
  {
    prompt: "Let it edit a notepad",
    reads: "references/interactables.md",
    steps: [
      {
        title: "app/MyRuntimeProvider.tsx",
        language: "tsx",
        code: `AuiConfig({
  unstable_interactables: unstable_Interactables(),
  tools: Tools({ toolkit }),
});`,
      },
      {
        title: "app/toolkit.tsx",
        language: "tsx",
        code: `    stateSchema: notepadSchema,
    render: ({ state, setState, version, streaming }) => (
      <Notepad
        value={state}
        onChange={setState}
        busy={streaming}
        readOnly={version ? !version.isLatest : false}
      />
    ),
  }),
});`,
      },
    ],
    reply:
      "The model can now create a notepad in the thread and edit it with update_notepad. Its state rides the thread history, so it survives a reload.",
  },
];
