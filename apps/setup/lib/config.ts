import { DEFAULT_DOCS_URL, DEFAULT_SETUP_SERVER } from "setup-agent/internal";

const trimmed = (value: string | undefined) =>
  value?.trim().replace(/\/+$/, "") || undefined;

const development = process.env.NODE_ENV === "development";

/** The setup worker (apps/checkout-worker) the browser and the agent meet on. */
export const CHECKOUT_BASE_URL =
  trimmed(process.env.NEXT_PUBLIC_CHECKOUT_URL) ??
  (development ? "http://localhost:8791" : DEFAULT_SETUP_SERVER);

/** The docs site: the product catalog, install guides, sign-in and Assistant Cloud projects. */
export const DOCS_URL =
  trimmed(process.env.NEXT_PUBLIC_DOCS_URL) ??
  (development ? "http://localhost:3000" : DEFAULT_DOCS_URL);

/** The Assistant Cloud dashboard. */
export const CLOUD_URL = "https://cloud.assistant-ui.com";

/** What a person tells their coding agent to start a setup. */
export { AGENT_SETUP_PROMPT } from "setup-agent/internal";
