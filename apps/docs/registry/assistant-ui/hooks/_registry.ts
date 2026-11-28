import type { Registry } from "../../schema";

export const hooks: Registry["items"] = [
  {
    name: "use-copy-to-clipboard",
    type: "registry:hook",
    title: "Use Copy To Clipboard",
    description: "Copy text to the clipboard with a temporary copied state.",
    files: [
      {
        path: "hooks/use-copy-to-clipboard.ts",
        type: "registry:hook",
        target: "hooks/use-copy-to-clipboard.ts",
      },
    ],
  },
  {
    name: "use-attachment-src",
    type: "registry:hook",
    title: "Use Attachment Src",
    description: "Resolve an image attachment to a preview source URL.",
    dependencies: ["@assistant-ui/react@^0.15.38", "zustand"],
    files: [
      {
        path: "hooks/use-attachment-src.ts",
        type: "registry:hook",
        target: "hooks/use-attachment-src.ts",
      },
    ],
  },
];
