import fs from "node:fs";
import path from "node:path";
import { Command } from "commander";
import { logger } from "../lib/utils/logger";
import { hasConfig } from "../lib/utils/config";
import {
  detectRegistryPlatform,
  getComponentsJsonStyle,
  needsComponentsJson,
  resolveRegistryItemUrl,
} from "../lib/utils/registry";
import { runSpawn, SpawnExitError, SpawnSignalError } from "../lib/run-spawn";
import {
  dlxCommand,
  SHADCN_PACKAGE,
  resolvePackageManager,
  type PackageManagerName,
  resolvePackageManagerForCwd,
} from "../lib/utils/package-manager";

export interface AddComponentsPlan {
  command: string;
  args: string[];
}

export function createAddComponentsPlan(params: {
  components: string[];
  packageManager: PackageManagerName;
  yes?: boolean;
  overwrite?: boolean;
  path?: string;
  style?: string;
  platform?: "web" | "native";
}): AddComponentsPlan {
  const componentsToAdd = params.components.map((c) => {
    if (!/^[a-zA-Z0-9-/]+$/.test(c)) {
      throw new Error(`Invalid component name: ${c}`);
    }
    return resolveRegistryItemUrl(c, params.style, params.platform);
  });

  const [command, dlxArgs] = dlxCommand(params.packageManager);
  const args = [...dlxArgs, SHADCN_PACKAGE, "add", ...componentsToAdd];

  // For npm, dlxArgs may already include `--yes` for npx auto-install.
  // This flag is for shadcn's own confirmation prompt.
  if (params.yes) args.push("--yes");
  if (params.overwrite) args.push("--overwrite");
  if (params.path) args.push("--path", params.path);

  return { command, args };
}

export const add = new Command()
  .name("add")
  .description("add a component to your project")
  .argument("<components...>", "the components to add")
  .option("-y, --yes", "skip confirmation prompt.", true)
  .option("-o, --overwrite", "overwrite existing files.", false)
  .option(
    "-c, --cwd <cwd>",
    "the working directory. defaults to the current directory.",
    process.cwd(),
  )
  .option("-p, --path <path>", "the path to add the component to.")
  .option("--use-npm", "explicitly use npm")
  .option("--use-pnpm", "explicitly use pnpm")
  .option("--use-yarn", "explicitly use yarn")
  .option("--use-bun", "explicitly use bun")
  .action(async (components: string[], opts) => {
    const platform = detectRegistryPlatform(opts.cwd);

    // Check if project is initialized
    if (!hasConfig(opts.cwd)) {
      logger.warn(
        `It looks like you haven't initialized your project yet. Defaulting to ${platform === "native" ? "the native component tree" : "Base UI flavored components"}. Run 'assistant-ui init' first for a configured setup.`,
      );
      logger.break();
    }

    logger.info(`Using the ${platform} registry tree.`);
    logger.step(`Adding ${components.length} component(s)...`);

    const packageManager = await resolvePackageManagerForCwd(
      opts.cwd,
      resolvePackageManager(opts),
    );
    const style =
      platform === "web" ? getComponentsJsonStyle(opts.cwd) : undefined;
    const { command, args } = createAddComponentsPlan({
      components,
      packageManager,
      yes: opts.yes,
      overwrite: opts.overwrite,
      path: opts.path,
      ...(style === undefined ? {} : { style }),
      platform,
    });

    try {
      await runSpawn(command, args, opts.cwd);
    } catch (error) {
      if (error instanceof SpawnSignalError) throw error;
      if (error instanceof SpawnExitError) {
        logger.error(`Process exited with code ${error.code}`);
        process.exit(error.code);
      }
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to add components: ${message}`);
      process.exit(1);
    }

    if (
      !fs.existsSync(path.join(opts.cwd, "components.json")) &&
      (await needsComponentsJson(
        resolveRegistryItemUrl(components[0]!, style, platform),
      ))
    ) {
      logger.error(
        `Nothing was added: this project has no components.json, and shadcn got no answer to its questions about creating one. ${
          platform === "native"
            ? "Create it as https://www.assistant-ui.com/docs/react-native#add-the-elements shows"
            : "Create it first with 'npx assistant-ui@latest init --yes' in a Next.js project or 'npx shadcn@latest init --defaults --yes' in any other"
        }, then run this command again.`,
      );
      process.exitCode = 1;
      return;
    }

    logger.success("Components added successfully!");
  });
