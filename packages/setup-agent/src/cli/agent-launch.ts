import { createInterface } from "node:readline/promises";
import { CODING_AGENTS, runCodingAgent } from "../agents";
import type { CodingAgent } from "../agents";
import { shellWord } from "../stream";

/** The agents `setup-agent <url>` can start itself, for a person who ran it in a terminal. */
const LAUNCHERS = CODING_AGENTS.filter(
  (
    agent,
  ): agent is CodingAgent & { launch: NonNullable<CodingAgent["launch"]> } =>
    agent.launch !== undefined,
);

const chooseLauncher = async () => {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    process.stdout.write(
      "This command is meant for a coding agent, and none is running here.\nStart one to do the install:\n",
    );
    LAUNCHERS.forEach((launcher, index) => {
      process.stdout.write(`  ${index + 1}. ${launcher.name}\n`);
    });
    while (true) {
      const answer = (
        await rl.question("Choose [1]: ").catch(() => process.exit(1))
      ).trim();
      if (answer === "") return LAUNCHERS[0]!;
      const byNumber = LAUNCHERS[Number(answer) - 1];
      if (byNumber) return byNumber;
      const byName = LAUNCHERS.find(
        (launcher) =>
          launcher.kind === answer.toLowerCase() ||
          launcher.name.toLowerCase() === answer.toLowerCase(),
      );
      if (byName) return byName;
      process.stdout.write("Enter a number from the list.\n");
    }
  } finally {
    rl.close();
  }
};

export const launchAgent = async (url: string) => {
  const launcher = await chooseLauncher();
  const prompt = `Run \`npx setup-agent ${shellWord(url)}\` and follow the instructions it prints.`;
  process.stdout.write(`\nStarting ${launcher.name}...\n\n`);
  const code = await runCodingAgent(launcher, prompt);
  if (code === undefined) {
    process.stderr.write(
      `${launcher.name} is not installed. Install it with:\n  ${launcher.launch.install}\nthen run this command again.\n`,
    );
  }
  // Exit once stdout and stderr have drained.
  process.exitCode = code ?? 1;
};
