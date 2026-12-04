export const DEFAULT_DOCS_URL = "https://www.assistant-ui.com";
export const DEFAULT_SETUP_SERVER = "https://checkout.assistant-ui.com";
export const DEFAULT_SETUP_APP_URL = "https://setup.assistant-ui.com";
export const AGENT_SETUP_PROMPT = "install and set up assistant-ui";

/**
 * Product names by slug, read from the catalog: its products are `## Name`
 * sections with a `Slug: slug` line, its guides and elements are
 * `- slug: Name (url, …)` bullets.
 */
export const parseCatalog = (markdown: string): Map<string, string> => {
  const names = new Map<string, string>();
  for (const match of markdown.matchAll(/^## (.+)\n+Slug: (\S+)$/gm)) {
    names.set(match[2]!, match[1]!.trim());
  }
  for (const match of markdown.matchAll(
    /^- ([a-z0-9][a-z0-9/-]*): ([^(\n]+?) \(https?:\/\//gm,
  )) {
    names.set(match[1]!, match[2]!.trim());
  }
  return names;
};
