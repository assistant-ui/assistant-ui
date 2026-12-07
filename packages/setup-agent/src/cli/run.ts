import { createHash, randomBytes } from "node:crypto";
import { readFile, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { detectAgentKind, isDirectInvocation } from "../agents";
import { noBrowserReason } from "../browser";
import { connectCheckout } from "../client";
import { loadGuide, renderText } from "../guide";
import type { Guide } from "../guide";
import { answerNeed } from "../needs";
import {
  currentPlan,
  isClosed,
  isLoopbackHostname,
  isValidModelAnswer,
} from "../protocol";
import type { Checkout } from "../protocol";
import { shellWord } from "../stream";
import { flagText, parseArgs } from "./args";
import { askSeed } from "./ask";
import { launchAgent } from "./agent-launch";
import { readRedeemKey, saveRedeemKey, writeEnvSecret } from "./env";
import { DEFAULT_COMMAND, DEFAULT_WAIT_SECONDS, HELP } from "./help";
import {
  answered,
  decided,
  fail,
  print,
  stillWaiting,
  summary,
} from "./output";
import {
  OFFICIAL_SETUP_SERVERS,
  localValues,
  parseTrustedSetupUrl,
} from "./security";
import { requireState, runStream } from "./session";
import type { RunSetupCommandOptions } from "./session";
import {
  TIMED_OUT,
  waitForInput,
  waitForPlan,
  waitForStart,
  waitSeconds,
  within,
} from "./waits";

const STEP_STATUSES: readonly Checkout.StepStatus[] = [
  "pending",
  "active",
  "done",
  "skipped",
  "blocked",
];

export const main = (argv: readonly string[]) => runSetupCommand(argv);

/**
 * Runs one setup command (`<url> <command> ...`) the way `npx setup-agent`
 * does, for a CLI that embeds setup as its own command.
 */
export const runSetupCommand = async (
  argv: readonly string[],
  options: RunSetupCommandOptions = {},
) => {
  const { positional, flags } = parseArgs(argv);
  const [first, command = "intro", ...rest] = positional;
  if (flags.has("help") || flags.has("h") || first === undefined) {
    process.stdout.write(HELP);
    return process.exit(first === undefined ? 1 : 0);
  }
  let url: string;
  try {
    url = parseTrustedSetupUrl(
      first,
      options.servers ?? OFFICIAL_SETUP_SERVERS,
    );
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
  if (command === "intro" && isDirectInvocation()) return launchAgent(url);

  // Commands that print guidance get their wording from the setup server.
  const client = await connectCheckout(url).catch((error: unknown) =>
    fail(error instanceof Error ? error.message : String(error)),
  );
  const commands = client.commands;
  // The wording comes from the setup server, fetched only when a command
  // prints some, so an outage never blocks a question, a plan or an answer.
  let guideLoad: Promise<Guide> | undefined;
  const guide = () =>
    (guideLoad ??= loadGuide(url, {
      started: "user",
      // Only a stream given the setup page's URL can open it.
      opened:
        command !== "stream" ||
        ((options.browser?.setupAppUrl ?? flagText(flags, "setup-app-url")) !==
          undefined &&
          (options.browser?.canOpen ?? true) &&
          !flags.has("no-open") &&
          noBrowserReason() === undefined),
    }));
  const waitCommand = (target: string) =>
    `${options.command ?? DEFAULT_COMMAND} ${shellWord(url)} wait ${target}`;

  try {
    switch (command) {
      case "intro": {
        // The steps are the server's, but each is one of these fixed actions.
        const intro = await guide();
        for (const step of intro.intro) {
          if (step.action === "announce-agent") {
            const kind = detectAgentKind();
            await commands["agent/intro"]({
              ...(kind !== undefined && { kind }),
            }).catch(() => {});
          } else if (step.action === "print") {
            process.stdout.write(
              renderText(intro, step.text, localValues(url, options.command)),
            );
          } else print(summary(requireState(client)));
        }
        break;
      }
      case "status": {
        print(summary(requireState(client)));
        break;
      }
      case "stream": {
        await runStream(client, url, flags, options, await guide());
        break;
      }
      case "answer": {
        const id =
          rest[0] ??
          fail("usage: answer <input-id|plan|finish> <answer> [--note <text>]");
        const note = flagText(flags, "note");
        const feedback = flagText(flags, "feedback");
        print(
          await answerNeed(client, id, rest[1], {
            ...(note !== undefined && { note }),
            ...(feedback !== undefined && { feedback }),
            ...(flags.has("dismiss") && { dismiss: true }),
          }),
        );
        break;
      }
      case "step": {
        const usage =
          "usage: step <step-id> <pending|active|done|skipped|blocked>";
        const stepId = rest[0] ?? fail(usage);
        const status = rest[1];
        if (!STEP_STATUSES.includes(status as Checkout.StepStatus)) fail(usage);
        const note = flagText(flags, "note");
        await commands["agent/step"]({
          stepId,
          status: status as Checkout.StepStatus,
          ...(note !== undefined && { note }),
        });
        print({ ok: true, stepId, status });
        break;
      }
      case "add-step": {
        const title = rest[0] ?? fail("usage: add-step <title>");
        const detail = flagText(flags, "detail");
        const product = flagText(flags, "product");
        const result = await commands["agent/add-step"]({
          title,
          ...(detail !== undefined && { detail }),
          ...(product !== undefined && { product }),
          ...(flags.has("active") && { active: true }),
        });
        print({ ok: true, ...result });
        break;
      }
      case "plan": {
        const file = flagText(flags, "file");
        const markdown =
          file !== undefined
            ? await readFile(resolve(file), "utf8").catch(() =>
                fail(`could not read ${file}`),
              )
            : (rest[0] ?? fail("usage: plan <markdown> | plan --file <path>"));
        const { revision } = await commands["agent/plan"]({ markdown });
        if (!flags.has("wait")) {
          print({ ok: true, revision });
          break;
        }
        const plan = await within(
          waitForPlan(client, revision),
          waitSeconds(flags, DEFAULT_WAIT_SECONDS),
        );
        print(
          plan === TIMED_OUT
            ? stillWaiting("plan", waitCommand("plan"), await guide())
            : decided(plan, requireState(client)),
        );
        break;
      }
      case "ask": {
        const seed = askSeed(rest, flags);
        const redeemKey =
          seed.kind === "model" ? randomBytes(32).toString("hex") : undefined;
        const redeemKeyHash =
          redeemKey === undefined
            ? undefined
            : createHash("sha256").update(redeemKey).digest("hex");
        const keyFile =
          redeemKey === undefined || redeemKeyHash === undefined
            ? undefined
            : await saveRedeemKey(redeemKeyHash, redeemKey).catch(
                (error: unknown) =>
                  fail(
                    `could not store the model redeem key: ${error instanceof Error ? error.message : String(error)}`,
                  ),
              );
        let inputId: string;
        try {
          ({ inputId } = await commands["agent/ask"]({
            ...seed,
            ...(redeemKeyHash !== undefined && { redeemKeyHash }),
          }));
        } catch (error) {
          if (keyFile !== undefined) await unlink(keyFile).catch(() => {});
          throw error;
        }
        if (!flags.has("wait")) {
          print({ ok: true, inputId });
          break;
        }
        const input = await within(
          waitForInput(client, inputId),
          waitSeconds(flags, DEFAULT_WAIT_SECONDS),
        );
        print(
          input === TIMED_OUT
            ? stillWaiting(inputId, waitCommand(inputId), await guide())
            : answered(input),
        );
        break;
      }
      case "wait": {
        const target =
          rest[0] ?? fail("usage: wait start | wait <input-id> | wait plan");
        const state = requireState(client);
        if (target === "start") {
          // Waiting for the user to open the setup page is idle time, so it has no limit by default.
          const status = await within(
            waitForStart(client),
            waitSeconds(flags, 0),
          );
          if (status === TIMED_OUT) {
            print(stillWaiting("start", waitCommand("start"), await guide()));
            break;
          }
          print({
            ok: status === "planning" || status === "installing",
            status,
          });
          break;
        }
        if (target === "plan") {
          const plan = currentPlan(state) ?? fail("no plan has been proposed");
          const decision = await within(
            waitForPlan(client, plan.revision),
            waitSeconds(flags, DEFAULT_WAIT_SECONDS),
          );
          print(
            decision === TIMED_OUT
              ? stillWaiting("plan", waitCommand("plan"), await guide())
              : decided(decision, requireState(client)),
          );
          break;
        }
        if (!state.inputs.some((input) => input.id === target)) {
          fail(`no input "${target}"`);
        }
        const input = await within(
          waitForInput(client, target),
          waitSeconds(flags, DEFAULT_WAIT_SECONDS),
        );
        print(
          input === TIMED_OUT
            ? stillWaiting(target, waitCommand(target), await guide())
            : answered(input),
        );
        break;
      }
      case "env": {
        const usage = "usage: env <input-id> <ENV_VAR> [--file <path>]";
        const inputId = rest[0] ?? fail(usage);
        const envKey = rest[1] ?? fail(usage);
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(envKey)) {
          fail(`"${envKey}" is not an environment variable name`);
        }
        const state = requireState(client);
        const input =
          state.inputs.find((candidate) => candidate.id === inputId) ??
          fail(`no input "${inputId}"`);
        const setupId = state.id ?? fail("the setup has not been created yet");
        if (isClosed(state)) {
          fail("the setup is not open");
        }
        if (input.status !== "answered") {
          fail(`input "${inputId}" is ${input.status}`);
        }
        if (
          input.kind !== "model" ||
          !isValidModelAnswer(input, input.answer ?? "")
        ) {
          fail(`input "${inputId}" is not an llm-provider answer`);
        }
        const storedKey =
          input.redeemKeyHash === undefined
            ? undefined
            : await readRedeemKey(input.redeemKeyHash);
        if (input.redeemKeyHash !== undefined && storedKey === undefined) {
          fail(`no local redeem key for "${inputId}"`);
        }
        const file = resolve(flagText(flags, "file") ?? ".env.local");
        await writeEnvSecret(file, envKey, async () => {
          const secretUrl = new URL(url);
          if (
            secretUrl.protocol !== "https:" &&
            !(
              secretUrl.protocol === "http:" &&
              isLoopbackHostname(secretUrl.hostname)
            )
          ) {
            fail("the key is only fetched over https");
          }
          const response = await fetch(
            `${url.replace(/\/$/, "")}/secret/${encodeURIComponent(inputId)}?setup=${encodeURIComponent(setupId)}`,
            storedKey === undefined
              ? undefined
              : { headers: { "Setup-Agent-Redeem-Key": storedKey.key } },
          );
          if (response.status === 403) {
            fail(`redeem key rejected for "${inputId}"`);
          }
          if (response.status === 404) {
            fail(
              `the key for "${inputId}" was already taken or never deposited`,
            );
          }
          if (!response.ok) fail(`could not fetch the key: ${response.status}`);
          const key = await response.text();
          // An API key is one word of letters, digits and a few separators;
          // anything else could break out of the env line, be read differently
          // by dotenv, or run as shell syntax when the file is sourced.
          if (!/^[A-Za-z0-9._~+/=:@%,-]+$/.test(key)) {
            fail("the deposited key is not a valid API key");
          }
          return key;
        });
        if (storedKey !== undefined) {
          await unlink(storedKey.file).catch((error: NodeJS.ErrnoException) => {
            if (error.code !== "ENOENT") {
              process.stderr.write(
                `warning: could not remove a redeem key: ${error.message}\n`,
              );
            }
          });
        }
        print({ ok: true, envKey, file });
        break;
      }
      case "ack": {
        const messageId = rest[0] ?? fail("usage: ack <message-id>");
        await commands["agent/ack"]({ messageId });
        print({ ok: true });
        break;
      }
      case "cancel": {
        const { id } = requireState(client);
        if (id !== null) await commands["checkout/cancel"]({ id });
        print({ ok: id !== null });
        break;
      }
      case "log": {
        const text = rest[0] ?? fail("usage: log <text>");
        await commands["agent/log"]({ text });
        print({ ok: true });
        break;
      }
      case "done": {
        // Fetched first, so an outage fails the command before it proposes closing.
        const hint = renderText(await guide(), "done.next");
        const summary = flagText(flags, "summary");
        const preview = flagText(flags, "preview");
        await commands["agent/done"]({
          ...(summary !== undefined && { summary }),
          ...(preview !== undefined && { preview }),
        });
        print({
          ok: true,
          status: "proposed",
          next: hint,
        });
        break;
      }
      default:
        fail(`unknown command "${command}"\n\n${HELP}`);
    }
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  } finally {
    client.dispose();
  }
};
