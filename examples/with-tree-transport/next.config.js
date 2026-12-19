import { withAui } from "@assistant-ui/next";
/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@assistant-ui/react",
    "@assistant-ui/ai-sdk",
    "@assistant-ui/react-ag-ui",
  ],
};

export default withAui(nextConfig);
