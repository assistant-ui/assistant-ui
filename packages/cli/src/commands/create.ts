import { Command, Option } from "commander";
import chalk from "chalk";
import { runCreate } from "./create/action";
import { exampleNames, templateNames } from "./create/metadata";

export {
  DEFAULT_PROJECT_DIRECTORY,
  projectNamePromptOptions,
  resolveCreateProjectDirectory,
  resolveProjectDirectoryGuidance,
} from "./create/project-directory";
export { PROJECT_METADATA, type ProjectMetadata } from "./create/metadata";
export {
  resolvePresetUrl,
  resolveProject,
  resolveScaffoldSelector,
  type ResolvedScaffoldSelector,
  type ScaffoldSelectorOptions,
} from "./create/selection";

export const create = new Command()
  .name("create")
  .description("create a new project")
  .argument("[project-directory]")
  .usage(`${chalk.green("[project-directory]")} [options]`)
  .option(
    "-t, --template <template>",
    `template to use (${templateNames.join(", ")})`,
  )
  .option(
    "-e, --example <example>",
    `create from an example (${exampleNames.join(", ")})`,
  )
  .option(
    "-p, --preset <name-or-url>",
    "preset name or URL (e.g., chatgpt or https://www.assistant-ui.com/playground/init?preset=chatgpt)",
  )
  .option("--use-npm", "explicitly use npm")
  .option("--use-pnpm", "explicitly use pnpm")
  .option("--use-yarn", "explicitly use yarn")
  .option("--use-bun", "explicitly use bun")
  .option("--native", "create an Expo / React Native project")
  .option("--ink", "create a React Ink terminal project")
  .option("--skip-install", "skip installing packages")
  .option("--skills", "add assistant-ui agent skills for AI coding assistants")
  .option("--no-skills", "skip adding assistant-ui agent skills")
  .addOption(
    new Option(
      "--cwd <cwd>",
      "the working directory. defaults to the current directory.",
    ).hideHelp(),
  )
  .addOption(
    new Option(
      "--debug-source-root <path>",
      "copy templates/examples from a local assistant-ui repo root",
    ).hideHelp(),
  )
  .action(async (projectDirectory, opts) => {
    await runCreate(projectDirectory, opts);
  });
