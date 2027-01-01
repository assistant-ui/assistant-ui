import { Command } from "commander";
import { create } from "./commands/create";
import { add } from "./commands/add";
import { codemodCommand, upgradeCommand } from "./commands/upgrade";
import { init } from "./commands/init";
import { update } from "./commands/update";
import { mcp } from "./commands/mcp";
import { agent } from "./commands/agent";
import { info } from "./commands/info";
import { doctor } from "./commands/doctor";
import { cloud } from "./commands/cloud";
import { setup } from "./commands/setup";
import { addAgentGate } from "./lib/agent-gate";
import { isNextProject, isShadcnProject } from "./lib/project-kind";
import { CLI_VERSION } from "./lib/cli-version";
import { addAgentSetupHelp, addAgentSetupHint } from "./lib/agent-setup-hint";

export function buildProgram() {
  const program = new Command()
    .name("assistant-ui")
    .description("add components and dependencies to your project")
    .version(CLI_VERSION)
    // Flags after a subcommand stay with it: `cloud` forwards `--version`, and
    // `cloud login` has its own `--no-open`.
    .enablePositionalOptions()
    .addCommand(setup)
    .addCommand(addAgentGate(add, { addsToProject: isShadcnProject }))
    .addCommand(
      addAgentSetupHint(addAgentGate(create, { projectArgument: true })),
    )
    .addCommand(
      addAgentSetupHint(
        addAgentGate(init, {
          projectArgument: true,
          addsToProject: (folder, { yes, preset }) =>
            yes === true &&
            !preset &&
            isNextProject(folder) &&
            !isShadcnProject(folder),
        }),
      ),
    )
    .addCommand(mcp)
    .addCommand(codemodCommand)
    .addCommand(upgradeCommand)
    .addCommand(update)
    .addCommand(agent)
    .addCommand(cloud)
    .addCommand(info)
    .addCommand(doctor);
  return addAgentSetupHelp(program);
}
