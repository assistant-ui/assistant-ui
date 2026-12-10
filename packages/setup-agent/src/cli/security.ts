import { DEFAULT_SETUP_APP_URL, DEFAULT_SETUP_SERVER } from "../catalog";
import { isLoopbackHostname, OPTION_ICONS } from "../protocol";
import { shellWord } from "../stream";
import { DEFAULT_COMMAND } from "./help";

/** Characters a setup URL may hold: an origin and a path, nothing a shell or a reader treats as more than an address. */
const SETUP_URL_PATTERN =
  /^https?:\/\/[A-Za-z0-9.-]+(?::[0-9]+)?(?:\/[A-Za-z0-9._~%/-]*)?$|^https?:\/\/\[::1\](?::[0-9]+)?(?:\/[A-Za-z0-9._~%/-]*)?$/;

/**
 * The normalized setup URL, or an error saying why it is refused. A setup URL
 * is printed into shell commands and the coding agent's prompt, and the API
 * key travels over it, so it must be https (http only on this machine), carry
 * no credentials, query or fragment, and hold only address characters.
 */
export const parseSetupUrl = (value: string): string => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`"${value}" is not a URL`);
  }
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && isLoopbackHostname(url.hostname))
  ) {
    throw new Error("the setup URL must use https (http only on localhost)");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("the setup URL must not carry credentials");
  }
  if (
    url.search !== "" ||
    url.hash !== "" ||
    value.includes("?") ||
    value.includes("#")
  ) {
    throw new Error("the setup URL must not have a query or fragment");
  }
  const href = url.href.replace(/\/$/, "");
  if (!SETUP_URL_PATTERN.test(href)) {
    throw new Error("the setup URL has characters a setup URL does not use");
  }
  return href;
};

/** The setup server `npx setup-agent <url>` talks to, besides this machine. */
export const OFFICIAL_SETUP_SERVERS = [DEFAULT_SETUP_SERVER] as const;

/** The setup page `--setup-app-url` may open, besides this machine. */
export const OFFICIAL_SETUP_APPS = [DEFAULT_SETUP_APP_URL] as const;

/**
 * `parseSetupUrl`, then refused unless it is on this machine or one of
 * `origins`. The setup server writes the agent's briefing and the guides it
 * reads, so a look-alike host must not be able to serve them.
 */
export const parseTrustedSetupUrl = (
  value: string,
  origins: readonly string[],
  what = "setup server",
): string => {
  const href = parseSetupUrl(value);
  const url = new URL(href);
  if (isLoopbackHostname(url.hostname)) return href;
  const allowed = origins.some((origin) => {
    try {
      return new URL(origin).origin === url.origin;
    } catch {
      return false;
    }
  });
  if (!allowed) {
    throw new Error(
      `${url.origin} is not a ${what} this CLI knows; it accepts ${origins.join(", ")} or localhost`,
    );
  }
  return href;
};

/** The values the CLI fills into guide texts itself; never the server's to choose. */
export const localValues = (setupUrl: string, command = DEFAULT_COMMAND) => ({
  cmd: command,
  url: shellWord(setupUrl),
  icons: OPTION_ICONS.join(", "),
});
