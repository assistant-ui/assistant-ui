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
import {
  fileList,
  missingFiles,
  previewAdd,
  type PreviewFile,
} from "../lib/shadcn-preview";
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
  cwd?: string;
}): AddComponentsPlan {
  const componentsToAdd = params.components.map((c) => {
    if (!/^[a-zA-Z0-9-/]+$/.test(c)) {
      throw new Error(`Invalid component name: ${c}`);
    }
    return resolveRegistryItemUrl(c, params.style, params.platform);
  });

  const [command, dlxArgs] = dlxCommand(params.packageManager, params.cwd);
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
      cwd: opts.cwd,
    });

    const hasComponentsJson = fs.existsSync(
      path.join(opts.cwd, "components.json"),
    );
    // Without a terminal, shadcn can stop at a question about an existing file
    // with exit code 0, so the files themselves have to show what it did.
    // shadcn's preview ignores --path, so there it cannot tell the files.
    let preview: PreviewFile[] = [];
    if (
      hasComponentsJson &&
      !opts.overwrite &&
      !opts.path &&
      !process.stdin.isTTY
    ) {
      try {
        preview = await previewAdd(
          packageManager,
          args.slice(args.indexOf("add") + 1),
          opts.cwd,
        );
      } catch (error) {
        if (error instanceof SpawnSignalError) throw error;
        const message = error instanceof Error ? error.message : String(error);
        logger.error(`Nothing was added: ${message}`);
        process.exitCode = 1;
        return;
      }
    }
    const inProject = (file: string) => path.resolve(opts.cwd, file);
    const existing = preview
      .filter((file) => file.action === "overwrite")
      .map((file) => ({
        path: file.path,
        content: fs.readFileSync(inProject(file.path), "utf8"),
      }));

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

    const kept = existing
      .filter(
        (file) =>
          fs.readFileSync(inProject(file.path), "utf8") === file.content,
      )
      .map((file) => file.path);
    const missing = missingFiles(preview, opts.cwd);
    const added = preview.some((file) => file.action === "create");
    if (missing.length > 0 || (kept.length > 0 && !added)) {
      logger.error(
        [
          ...(missing.length > 0
            ? ["Not everything was added. Missing:", ...fileList(missing)]
            : ["Nothing was added."]),
          ...(kept.length > 0
            ? [
                "These files have other content than the component's, and shadcn got no yes to replacing them:",
                ...fileList(kept),
                "Pass '--overwrite' to replace them, or put 'yes n |' before the command to keep them and add the rest.",
              ]
            : []),
        ].join("\n"),
      );
      process.exitCode = 1;
      return;
    }

    logger.success("Components added successfully!");
    if (kept.length > 0)
      logger.info(["Kept your own:", ...fileList(kept)].join("\n"));
  });
