import type { Registry } from "../../schema";

export const ui: Registry["items"] = [
  {
    name: "badge",
    type: "registry:ui",
    title: "Badge",
    description: "Small label for status, categories, and metadata.",
    dependencies: ["class-variance-authority", "@base-ui/react"],
    files: [
      {
        path: "ui/badge.tsx",
        type: "registry:ui",
        target: "components/ui/badge.tsx",
      },
    ],
  },
];
