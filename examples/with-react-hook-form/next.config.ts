import { withAui } from "@assistant-ui/next";
import type { NextConfig } from "next";

// `pnpm build:appos` builds the app for appOS: the docs run it from that bundle.
const nextConfig: NextConfig =
  process.env.npm_lifecycle_event === "build:appos"
    ? {
        adapterPath: require.resolve("@assistant-ui/appos/next"),
        distDir: ".next-appos",
      }
    : {};

export default withAui(nextConfig);
