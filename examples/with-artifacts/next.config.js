import { createRequire } from "node:module";
import { withAui } from "@assistant-ui/next";

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@assistant-ui/react",
    "@assistant-ui/ai-sdk",
    "@assistant-ui/react-markdown",
  ],
  // `pnpm build:appos` builds the app for appOS: the docs run it from that bundle.
  ...(process.env.npm_lifecycle_event === "build:appos" && {
    adapterPath: createRequire(import.meta.url).resolve(
      "@assistant-ui/appos/next",
    ),
    distDir: ".next-appos",
  }),
};

export default withAui(nextConfig);
