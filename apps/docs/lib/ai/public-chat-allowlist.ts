/**
 * What a signed-out request to `/api/chat` may carry from the site's own
 * chats: the system prompt fragments and the tool definitions they send, as
 * SHA-256 hashes of the exact text. Anything else a signed-out client sends is
 * not passed to the model.
 *
 * public-chat-allowlist.test.ts recomputes the entries built from source (the
 * landing demo's instructions and rendering tools) and fails with the new hash
 * when one changes. The entries marked "captured" are the definitions the
 * browser builds at runtime (interactable tools), taken from a site request;
 * if one changes, the route drops that tool for signed-out visitors and logs
 * `[api/chat] dropped client tool <name> <hash>`, so its new hash can be
 * copied from the log.
 */

export type SystemFragment = {
  /** Where the fragment comes from, for logs and tests. */
  id: string;
  sha256: string;
  /** How many `\n\n`-separated paragraphs the fragment spans. */
  paragraphs: number;
};

/**
 * In the order the route puts them in the system prompt, so a surface's prompt
 * is the same bytes on every request whatever order the browser mounted them.
 */
export const ALLOWED_SYSTEM_FRAGMENTS: readonly SystemFragment[] = [
  {
    // components/pages/home/demo/generative-ui.tsx GENERATIVE_UI_INSTRUCTION
    id: "home-generative-ui",
    sha256: "7eb72417bb4828b94667769d62ade978f8fd52c8f05f3e6759aa2490bf2fe21a",
    paragraphs: 1,
  },
  {
    // components/pages/home/demo/commands.tsx COMMAND_INSTRUCTION
    id: "home-commands",
    sha256: "d66a340c767c137b8f2aecef15c83873cc89336164566a73eb2616d524985636",
    paragraphs: 1,
  },
  {
    // buildWidgetInstructions(generativeUI.tools, WIDGET_INSTRUCTIONS_OPTIONS)
    id: "home-widgets",
    sha256: "ceb238b05a0bba14f3245e05c251b8d272f821da660a719724b852a73d0e6315",
    paragraphs: 64,
  },
];

/** Tool name to the hash of its `{ description, parameters }` JSON. */
export const ALLOWED_CLIENT_TOOLS: Readonly<Record<string, string>> = {
  // The landing demo's rendering tools (generativeUI.toolkit).
  edit_widget:
    "dadbae8246d8e0a4d3e5ff371947e54feb300bf20ab28b747562ffa7ce441a57",
  preview_widget:
    "b97692ef146fa3df0f4e9cc6edb59b139fe94383f044203883698c605ea5b3b8",
  read_me: "88cbf498de08920780405354f27611b7fc5d00fbb62e16ff90a14582385bfe23",
  render_spec:
    "6b35926e7b797ddb93b28536aea040a5c87c03991e3c30afda5c6746e7050dfb",
  show_widget:
    "b5c23e0c407cb416812e55228932b8413a39390b014a9ab8ebe4f9596069ccc6",
  // Captured: the docs toolkit's notepad and its update tool.
  notepad: "7d10d9dfe3817ab5bd5e9866df8cc5b6fc7041f11e5abe0b384694f3a53fbaf3",
  update_notepad:
    "dd42b59e00fbe2cb929f4e6a2b9f3d0594b64a4f0214d313cbcc2639c5d518fe",
  // Captured: the task board on /docs/tools/interactables.
  update_taskBoard:
    "b941c25c3609802a0f5e71f02673cb331792d82825f2ae10a1562195ac733c9b",
};
