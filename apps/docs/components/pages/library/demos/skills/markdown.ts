import type { SkillPrompt } from "./skill-demo";

export const markdown: readonly SkillPrompt[] = [
  {
    prompt: "Highlight code in replies",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest add shiki-highlighter",
      },
      {
        title: "components/assistant-ui/elements/markdown-text.tsx",
        language: "tsx",
        code: `const defaultComponents = memoizeMarkdownComponents({
  SyntaxHighlighter,
});`,
      },
    ],
    reply:
      "Fenced code now gets Shiki colors. It waits for the message part to settle before tokenizing, so code stays plain while streaming.",
  },
  {
    prompt: "Render math in replies",
    reads: "references/latex-mermaid.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npm install katex rehype-katex remark-math",
      },
      {
        title: "components/assistant-ui/elements/markdown-text.tsx",
        language: "tsx",
        code: `const preprocess = (text: string) =>
  escapeCurrencyDollars(normalizeMathDelimiters(text));

export function MarkdownText() {
  return (
    <MarkdownTextPrimitive
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      preprocess={preprocess}
    />
  );
}`,
      },
    ],
    reply:
      "Replies now render math with KaTeX and leave prices like $5 alone. Import katex/dist/katex.min.css once, or the math shows unstyled.",
  },
  {
    prompt: "Draw Mermaid diagrams",
    reads: "references/latex-mermaid.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest add mermaid-diagram",
      },
      {
        title: "components/assistant-ui/elements/markdown-text.tsx",
        language: "tsx",
        code: `export function MarkdownText() {
  return (
    <MarkdownTextPrimitive
      componentsByLanguage={{
        mermaid: { SyntaxHighlighter: MermaidDiagram },
      }}
    />
  );
}`,
      },
    ],
    reply:
      "Mermaid fences now render as diagrams. A skeleton shows while the reply streams, and the diagram parses once the part completes.",
  },
];
