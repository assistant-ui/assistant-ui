export type ExampleItem = {
  title: string;
  description?: string;
  image: string;
  link: string;
  external?: boolean;
  githubLink?: string;
  /** The hosted app, for an example whose page frames a deployment. */
  liveUrl?: string;
  /**
   * The example's folder under examples/, when its page runs it as an Alto
   * app. scripts/build-alto-examples.mjs builds it; the page embeds it.
   */
  alto?: string;
};

const INTERNAL_EXAMPLES: ExampleItem[] = [
  {
    title: "Agentbase",
    image: "/screenshot/examples/agentbase.png",
    description: "A complete chat app built from every layer of assistant-ui.",
    link: "/examples/agentbase",
    liveUrl: "https://aui-agentbase.vercel.app/",
  },
  {
    title: "Modal",
    image: "/screenshot/examples/modal.png",
    description: "Floating button that opens an AI assistant chat box.",
    link: "/examples/modal",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/components/pages/docs/samples/assistant-modal.tsx",
  },
  {
    title: "Form Filling Co-Pilot",
    image: "/screenshot/examples/form-demo.png",
    description: "AssistantSidebar copilot which fills forms for the user.",
    link: "/examples/form-demo",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/blob/main/examples/with-react-hook-form/app/page.tsx",
    alto: "with-react-hook-form",
  },
  {
    title: "ChatGPT Clone",
    image: "/screenshot/examples/chatgpt.png",
    description: "Customized colors and styles for a ChatGPT look and feel.",
    link: "/examples/chatgpt",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/components/pages/examples/chatgpt.tsx",
  },
  {
    title: "Claude Clone",
    image: "/screenshot/examples/claude.png",
    description: "Customized colors and styles for a Claude look and feel.",
    link: "/examples/claude",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/components/pages/examples/claude.tsx",
  },
  {
    title: "Gemini Clone",
    image: "/screenshot/examples/gemini.png",
    description: "Customized colors and styles for a Gemini look and feel.",
    link: "/examples/gemini",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/components/pages/examples/gemini.tsx",
  },
  {
    title: "Grok Clone",
    image: "/screenshot/examples/grok.png",
    description: "Customized colors and styles for a Grok look and feel.",
    link: "/examples/grok",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/components/pages/examples/grok.tsx",
  },
  {
    title: "Perplexity Clone",
    image: "/screenshot/examples/perplexity.png",
    description: "Customized colors and styles for a Perplexity look and feel.",
    link: "/examples/perplexity",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/components/pages/examples/perplexity.tsx",
  },
  {
    title: "AI SDK",
    image: "/screenshot/examples/ai-sdk.png",
    description: "Chat persistence with AI SDK.",
    link: "/examples/ai-sdk",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/components/pages/examples/base.tsx",
  },
  {
    title: "Mem0 - ChatGPT with memory",
    image: "/screenshot/examples/mem0.png",
    description:
      "A personalized AI chat app powered by Mem0 that remembers your preferences, facts, and memories.",
    link: "/examples/mem0",
    githubLink:
      "https://github.com/mem0ai/mem0/blob/main/examples/mem0-demo/components/assistant-ui/thread.tsx",
  },
  {
    title: "LangGraph Stockbroker",
    image: "/screenshot/stockbroker.png",
    description: "A stockbroker showing human in the loop with LangGraph",
    link: "/examples/stockbroker",
    githubLink: "https://github.com/assistant-ui/assistant-ui-stockbroker",
  },
  {
    title: "Artifacts",
    image: "/screenshot/examples/artifacts.png",
    description:
      "Open Source Claude Artifacts. You can ask the bot to generate websites.",
    link: "/examples/artifacts",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/tree/main/examples/with-artifacts",
    alto: "with-artifacts",
  },
  {
    title: "Expo (React Native)",
    image: "/screenshot/examples/expo.png",
    description:
      "Native iOS & Android chat app with drawer navigation and thread management.",
    link: "/examples/expo",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/tree/main/examples/with-expo",
  },
  {
    title: "Generative UI",
    image: "/screenshot/examples/generative-ui.png",
    description:
      "The model answers each question in Markdown, with the app's components, or with a sandboxed widget.",
    link: "/examples/generative-ui",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/tree/main/examples/with-generative-ui",
  },
  {
    title: "Article Assistant",
    image: "/screenshot/examples/article-assistant.png",
    description:
      "AssistantModal that answers questions about the page you're reading.",
    link: "/examples/article-assistant",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/tree/main/examples/with-article-assistant",
    alto: "with-article-assistant",
  },
  {
    title: "Interactables",
    image: "/screenshot/examples/interactables.png",
    description:
      "Task board and sticky notes with AI-driven state updates and localStorage persistence.",
    link: "/examples/interactables",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/tree/main/examples/with-interactables",
    alto: "with-interactables",
  },
];

const COMMUNITY_EXAMPLES: ExampleItem[] = [
  {
    title: "Mastra UI Dojo",
    image: "/screenshot/examples/mastra-ui-dojo.png",
    description:
      "Mastra integrated with AI SDK, Assistant UI, and CopilotKit — compare side-by-side.",
    link: "https://github.com/mastra-ai/ui-dojo",
    external: true,
  },
  {
    title: "Open Canvas",
    image: "/screenshot/open-canvas.png",
    description: "OSS implementation of ChatGPT's Canvas.",
    link: "https://github.com/langchain-ai/open-canvas",
    external: true,
  },
  {
    title: "FastAPI + LangGraph",
    image: "/screenshot/examples/fastapi-langgraph.png",
    description:
      "Integration of a FastAPI + LangGraph server with assistant-ui.",
    link: "https://github.com/Yonom/assistant-ui-langgraph-fastapi",
    external: true,
  },
];

export { INTERNAL_EXAMPLES, COMMUNITY_EXAMPLES };

export function getExampleSlug(item: ExampleItem): string | undefined {
  if (item.external) return undefined;
  const match = /^\/examples\/([^/?#]+)$/.exec(item.link);
  return match?.[1];
}

export function getInternalExamplePages(): ExampleItem[] {
  return INTERNAL_EXAMPLES.filter((item) => getExampleSlug(item) != null);
}

export function getExampleBySlug(slug: string): ExampleItem | undefined {
  return getInternalExamplePages().find(
    (item) => getExampleSlug(item) === slug,
  );
}

export function getExampleNeighbors(slug: string): {
  previous?: ExampleItem;
  next?: ExampleItem;
} {
  const items = getInternalExamplePages();
  const index = items.findIndex((item) => getExampleSlug(item) === slug);
  if (index === -1) return {};
  const previous = items[index - 1];
  const next = items[index + 1];
  return {
    ...(previous && { previous }),
    ...(next && { next }),
  };
}

/** The examples/ folders a docs page embeds with `AltoDemo`. */
const DOCS_PAGE_DEMOS = ["with-memory-demo"];

/** The examples/ folders the docs run as Alto apps. */
export function getAltoExamples(): string[] {
  return [
    ...INTERNAL_EXAMPLES.flatMap((item) => (item.alto ? [item.alto] : [])),
    ...DOCS_PAGE_DEMOS,
  ];
}
