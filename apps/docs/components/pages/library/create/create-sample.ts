import {
  CompositeAttachmentAdapter,
  SimpleImageAttachmentAdapter,
  SimpleTextAttachmentAdapter,
  type ChatModelAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/react";

const SENT_AT = new Date("2026-11-30T09:00:00Z");
const ANSWERED_AT = new Date("2026-11-30T09:00:05Z");

const ANSWER = `Wrap your app in a runtime provider, then render the thread where the chat should appear.

- **Runtime** keeps the messages and talks to your model.
- **Thread** shows the conversation and the composer.
- **Components** like attachments and sources plug into the thread.

\`\`\`tsx
<AssistantRuntimeProvider runtime={runtime}>
  <Thread />
</AssistantRuntimeProvider>
\`\`\``;

export const SAMPLE_CONVERSATION: readonly ThreadMessageLike[] = [
  {
    id: "create-sample-user",
    role: "user",
    createdAt: SENT_AT,
    content: "How do I add a chat to my Next.js app?",
    attachments: [
      {
        id: "create-sample-notes",
        type: "document",
        name: "notes.md",
        contentType: "text/markdown",
        status: { type: "complete" },
        content: [{ type: "text", text: "A support chat for the docs site." }],
      },
    ],
  },
  {
    id: "create-sample-assistant",
    role: "assistant",
    createdAt: ANSWERED_AT,
    status: { type: "complete", reason: "stop" },
    content: [
      {
        type: "reasoning",
        text: "The reader wants the smallest setup: a runtime, a provider and a thread.",
      },
      { type: "text", text: ANSWER },
      {
        type: "source",
        sourceType: "url",
        id: "create-sample-source-react",
        url: "https://react.dev",
        title: "React Documentation",
      },
      {
        type: "source",
        sourceType: "url",
        id: "create-sample-source-next",
        url: "https://nextjs.org",
        title: "Next.js",
      },
    ],
  },
];

export const SAMPLE_NEW_CHAT: readonly ThreadMessageLike[] = [];

const REPLY = [
  "This preview ",
  "answers with a short ",
  "scripted reply, ",
  "so nothing leaves your browser. ",
  "In your project, ",
  "the same thread streams ",
  "from your own model.",
];

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });

export const sampleChatModel: ChatModelAdapter = {
  async *run({ abortSignal }) {
    let text = "";
    for (const chunk of REPLY) {
      await pause(90, abortSignal);
      if (abortSignal.aborted) return;
      text += chunk;
      yield { content: [{ type: "text", text }] };
    }
  },
};

export const sampleAttachments = new CompositeAttachmentAdapter([
  new SimpleImageAttachmentAdapter(),
  new SimpleTextAttachmentAdapter(),
]);
