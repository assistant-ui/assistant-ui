import { Command, Option } from "commander";
import fs from "node:fs";
import path from "node:path";
import * as p from "@clack/prompts";
import { runSpawn, SpawnExitError, SpawnSignalError } from "../lib/run-spawn";
import { logger } from "../lib/utils/logger";
import {
  dlxCommand,
  SHADCN_PACKAGE,
  resolvePackageManager,
  resolvePackageManagerForCwd,
} from "../lib/utils/package-manager";
import {
  getComponentsJsonStyle,
  resolveQuickStartRegistryUrl,
} from "../lib/utils/registry";
import {
  describeInitFinish,
  finishExistingProjectInit,
  snapshotProjectFonts,
} from "../lib/init-finish";
import {
  blockingPaths,
  fileList,
  missingFiles,
  previewInit,
  readShadcnProject,
  type ShadcnProject,
} from "../lib/shadcn-preview";
import { create } from "./create";

interface ExistingProjectInitPlan {
  initArgs: string[];
  addArgs: string[];
}

export function createExistingProjectInitPlan(params: {
  yes: boolean;
  overwrite: boolean;
}): ExistingProjectInitPlan {
  const { yes, overwrite } = params;
  const initArgs = yes
    ? [SHADCN_PACKAGE, "init", "--defaults", "--yes"]
    : [SHADCN_PACKAGE, "init"];
  const addArgs = [SHADCN_PACKAGE, "add"];
  if (yes) addArgs.push("--yes");
  if (overwrite) addArgs.push("--overwrite");

  return { initArgs, addArgs };
}

export function isNonInteractiveShell(
  stdinIsTTY = process.stdin.isTTY,
): boolean {
  return !stdinIsTTY;
}

/**
 * True when shadcn supports the project as it is. In any other, `shadcn init`
 * says what is missing and stops before it writes anything.
 */
const isSupportedByShadcn = (project: ShadcnProject) =>
  project.frameworkName !== "manual" &&
  project.tailwindCss !== null &&
  project.importAlias !== null;

export const init = new Command()
  .name("init")
  .description("initialize assistant-ui in an existing project")
  .argument("[project-directory]", "directory for the new project")
  .option("-y, --yes", "skip confirmation prompt.", false)
  .option("-o, --overwrite", "overwrite existing files.", false)
  .option(
    "-c, --cwd <cwd>",
    "the working directory. defaults to the current directory.",
    process.cwd(),
  )
  .addOption(
    new Option(
      "-p, --preset <name-or-url>",
      "preset name or URL (forwarded to 'assistant-ui create')",
    ).hideHelp(),
  )
  .option("--use-npm", "explicitly use npm")
  .option("--use-pnpm", "explicitly use pnpm")
  .option("--use-yarn", "explicitly use yarn")
  .option("--use-bun", "explicitly use bun")
  .option("--skip-install", "skip installing packages")
  .action(async (projectDirectory, opts) => {
    const cwd = opts.cwd;
    const presetUrl = opts.preset as string | undefined;
    const targetDir = projectDirectory
      ? path.resolve(cwd, projectDirectory)
      : cwd;

    const componentsConfigPath = path.join(targetDir, "components.json");

    if (!presetUrl && fs.existsSync(componentsConfigPath)) {
      logger.warn("Project is already initialized.");
      logger.info("Use 'assistant-ui add' to add more components.");
      return;
    }

    const packageJsonPath = path.join(targetDir, "package.json");
    const packageJsonExists = fs.existsSync(packageJsonPath);

    if (presetUrl || !packageJsonExists) {
      if (!presetUrl) {
        logger.info("No existing project found. Running 'create' instead...");
        logger.break();
      }

      const createArgs = projectDirectory ? [targetDir] : ["--cwd", cwd];
      if (presetUrl) createArgs.push("--preset", presetUrl);
      if (opts.useNpm) createArgs.push("--use-npm");
      if (opts.usePnpm) createArgs.push("--use-pnpm");
      if (opts.useYarn) createArgs.push("--use-yarn");
      if (opts.useBun) createArgs.push("--use-bun");
      if (opts.skipInstall) createArgs.push("--skip-install");

      await create.parseAsync(createArgs, { from: "user" });
      return;
    }

    logger.info("Initializing assistant-ui in existing project...");
    logger.break();

    if (!opts.yes && isNonInteractiveShell()) {
      logger.error(
        [
          "Detected a non-interactive shell, but 'assistant-ui init' needs interactive prompts by default.",
          "To run this in CI/agent mode, re-run with '--yes' so shadcn initialization and component install run non-interactively.",
          "Example: assistant-ui init --yes",
        ].join("\n"),
      );
      process.exit(1);
    }

    try {
      const pm = await resolvePackageManagerForCwd(
        targetDir,
        resolvePackageManager(opts),
      );
      const [dlxCmd, dlxArgs] = dlxCommand(pm, targetDir);

      logger.step("Checking which files init will write...");
      const project = await readShadcnProject(pm, targetDir);
      const unsupported =
        project.frameworkName === "next-pages"
          ? "init needs the Next.js App Router, in 'src/app' when the project has a 'src' folder and in 'app' otherwise, and this project has none there."
          : project.importAlias?.startsWith("#")
            ? "this project's import alias is in the 'imports' of its package.json, so init cannot tell which of your files it would replace."
            : undefined;
      if (unsupported !== undefined) {
        logger.error(
          [
            `Nothing was changed: ${unsupported}`,
            "To add only the chat components, run 'npx shadcn@latest init' and then 'npx assistant-ui@latest add thread'.",
          ].join("\n"),
        );
        process.exitCode = 1;
        return;
      }
      const files = isSupportedByShadcn(project)
        ? await previewInit(
            pm,
            [resolveQuickStartRegistryUrl()],
            project,
            targetDir,
          )
        : [];
      let overwrite: boolean = opts.overwrite;

      const blocking = blockingPaths(files, targetDir);
      if (blocking.length > 0) {
        logger.error(
          [
            "Nothing was changed: init cannot write its files while these are in the way:",
            ...fileList(blocking),
            "Move or rename them, then run init again.",
          ].join("\n"),
        );
        process.exitCode = 1;
        return;
      }

      const replaced = files
        .filter((file) => file.action === "overwrite")
        .map((file) => file.path);
      if (replaced.length > 0 && !overwrite) {
        if (opts.yes) {
          logger.error(
            [
              "Nothing was changed: init would replace these files of yours:",
              ...fileList(replaced),
              "Move or rename them, or pass '--overwrite' to replace them.",
            ].join("\n"),
          );
          process.exitCode = 1;
          return;
        }
        logger.warn(
          [
            "init will replace these files of yours:",
            ...fileList(replaced),
          ].join("\n"),
        );
        const replace = await p.confirm({
          message: "Replace them?",
          initialValue: false,
        });
        if (replace !== true) {
          p.cancel("Nothing was changed.");
          process.exitCode = 1;
          return;
        }
        overwrite = true;
      }

      const { initArgs, addArgs } = createExistingProjectInitPlan({
        yes: opts.yes,
        overwrite,
      });

      const fontSnapshots = snapshotProjectFonts(targetDir);
      await runSpawn(dlxCmd, [...dlxArgs, ...initArgs], targetDir);
      const registryUrl = resolveQuickStartRegistryUrl(
        getComponentsJsonStyle(targetDir),
      );
      const addCommand = [...dlxArgs, ...addArgs, registryUrl];
      await runSpawn(dlxCmd, addCommand, targetDir);

      const missing = missingFiles(files, targetDir);
      if (missing.length > 0) {
        logger.error(
          [
            "Initialization is not complete. shadcn did not write:",
            ...fileList(missing),
            `To finish, run '${[dlxCmd, ...addCommand].join(" ")}' in the project.`,
          ].join("\n"),
        );
        process.exitCode = 1;
        return;
      }

      const finish = finishExistingProjectInit(targetDir, fontSnapshots);

      logger.break();
      logger.success("Project initialized successfully!");
      for (const line of describeInitFinish(finish)) logger.info(line);
      logger.info("You can now add more components with 'assistant-ui add'");
    } catch (error) {
      if (error instanceof SpawnSignalError) throw error;
      if (error instanceof SpawnExitError) {
        logger.error(`Initialization failed with code ${error.code}`);
        process.exit(error.code);
      }
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to initialize: ${message}`);
      process.exit(1);
    }
  });
