import type { CheckoutClient } from "../client";
import type { Checkout } from "../protocol";
import { noBrowserReason } from "../browser";
import { followSetup, shellWord, stopWhenClosed } from "../stream";
import type { Guide } from "../guide";
import { flagText } from "./args";
import type { Parsed } from "./args";
import { DEFAULT_COMMAND } from "./help";
import { fail } from "./output";
import {
  OFFICIAL_SETUP_APPS,
  parseSetupUrl,
  parseTrustedSetupUrl,
} from "./security";

export type RunSetupCommandOptions = {
  /** How the agent invokes these commands, before the URL; `npx setup-agent` by default. */
  command?: string;
  /** Lets "stream" open the setup page when the setup waits on the user, as `--setup-app-url` does. */
  browser?: { setupAppUrl: string; canOpen?: boolean };
  /**
   * Setup server origins the `<url>` may name, in place of
   * `OFFICIAL_SETUP_SERVERS`. A URL on this machine is always accepted.
   */
  servers?: readonly string[];
};

export const requireState = (client: CheckoutClient): Checkout.State =>
  client.state ?? fail("the setup has no state");

export const runStream = async (
  client: CheckoutClient,
  url: string,
  flags: Parsed["flags"],
  options: RunSetupCommandOptions,
  guide: Guide,
) => {
  // The embedding CLI's own setup page is its to choose; the flag is not.
  const setupAppFlag = flagText(flags, "setup-app-url");
  const setupAppUrl =
    options.browser?.setupAppUrl ??
    (setupAppFlag === undefined
      ? undefined
      : parseTrustedSetupUrl(setupAppFlag, OFFICIAL_SETUP_APPS, "setup page"));
  const linkId = new URL(url).pathname.split("/").filter(Boolean).at(-1);
  const stream = await followSetup(client, {
    guide,
    ...(setupAppUrl !== undefined &&
      linkId !== undefined && {
        browser: {
          setupAppUrl: parseSetupUrl(setupAppUrl),
          linkId,
          answerCommand: `${options.command ?? DEFAULT_COMMAND} ${shellWord(url)} answer`,
          canOpen:
            (options.browser?.canOpen ?? true) &&
            !flags.has("no-open") &&
            noBrowserReason() === undefined,
        },
      }),
  });
  const stop = () => {
    void stream.stop().finally(() => {
      client.dispose();
      process.exit(0);
    });
  };
  process.on("SIGHUP", stop);
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  // The link holds this one setup, so the stream ends with it.
  stopWhenClosed(client, stop);
  await new Promise(() => {});
};
