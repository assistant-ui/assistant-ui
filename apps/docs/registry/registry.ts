import type { Block } from "@/lib/blocks";

/** A block built in this folder. Only the Library lists these; the Blocks page lists `BLOCKS` from `lib/blocks.ts`. */
export type LibraryBlock = Pick<
  Block,
  "slug" | "title" | "description" | "githubLink" | "previewUrl" | "source"
>;

export const LIBRARY_BLOCKS: readonly LibraryBlock[] = [
  {
    slug: "memory",
    title: "Memory",
    description:
      "A chat that remembers you across chats, showing what each reply saved and letting you forget any of it.",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/tree/main/apps/docs/registry/blocks/memory",
    previewUrl: "/blocks/demos/memory",
    source: {
      directory: "apps/docs/registry/blocks/memory",
      include: ["app", "components", "lib", ".env.example", "README.md"],
      entry: "app/memory/page.tsx",
    },
  },
  {
    slug: "chat",
    title: "Chat",
    description:
      "A general chat with a sidebar of chats, replies that think in steps and stream in, versions to page through, and a message box with files, models and dictation.",
    githubLink:
      "https://github.com/assistant-ui/assistant-ui/tree/main/apps/docs/registry/blocks/chat",
    previewUrl: "/blocks/demos/chat",
    source: {
      directory: "apps/docs/registry/blocks/chat",
      include: ["app", "components", "lib", ".env.example", "README.md"],
      entry: "app/chat/page.tsx",
    },
  },
];

export function getLibraryBlock(slug: string): LibraryBlock | undefined {
  return LIBRARY_BLOCKS.find((block) => block.slug === slug);
}
