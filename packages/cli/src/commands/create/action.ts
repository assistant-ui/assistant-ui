import path from "node:path";
import * as p from "@clack/prompts";
import { logger } from "../../lib/utils/logger";
import {
  resolveLatestReleaseRef,
  type TransformResult,
} from "../../lib/create-project";
import { SpawnExitError, SpawnSignalError } from "../../lib/run-spawn";
import {
  resolvePackageManager,
  resolvePackageManagerForCwd,
} from "../../lib/utils/package-manager";
import { resolveSkillsInstall } from "../../lib/agent-skill";
import {
  projectNamePromptOptions,
  resolveCreateProjectDirectory,
  resolveProjectDirectoryGuidance,
  validateProjectDirectory,
} from "./project-directory";
import {
  resolveProject,
  resolveScaffoldSelector,
  type ResolvedScaffoldSelector,
} from "./selection";
import {
  addAgentSkills,
  applyPreset,
  createProjectCleanup,
  downloadAndTransformProject,
  formatCreatedProject,
  presetCommand,
  skillsCommand,
} from "./scaffold";
import { logDependencyInstallFailed, logProjectCreated } from "./output";

export interface CreateCommandOptions {
  template?: string;
  example?: string;
  preset?: string;
  native?: boolean;
  ink?: boolean;
  skipInstall?: boolean;
  skills?: boolean;
  useNpm?: boolean;
  usePnpm?: boolean;
  useYarn?: boolean;
  useBun?: boolean;
  cwd?: string;
  debugSourceRoot?: string;
}

export async function runCreate(
  projectDirectory: string | undefined,
  opts: CreateCommandOptions,
) {
  let scaffoldSelector: ResolvedScaffoldSelector;
  try {
    scaffoldSelector = resolveScaffoldSelector(opts);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(message);
    process.exit(1);
  }

  const localSourceRoot = opts.debugSourceRoot
    ? path.resolve(opts.debugSourceRoot)
    : undefined;

  // Start release ref resolution early (runs during user prompts)
  const refPromise = localSourceRoot
    ? Promise.resolve(undefined)
    : resolveLatestReleaseRef();

  // 1. Resolve project directory
  let resolvedProjectDirectory = resolveCreateProjectDirectory({
    ...(projectDirectory !== undefined && { projectDirectory }),
  });

  if (!resolvedProjectDirectory) {
    const result = await p.text(projectNamePromptOptions);

    if (p.isCancel(result)) {
      p.cancel("Project creation cancelled.");
      process.exit(0);
    }

    resolvedProjectDirectory = result;
  }

  // Check directory
  const absoluteProjectDir = path.resolve(
    opts.cwd ?? process.cwd(),
    resolvedProjectDirectory,
  );
  const { display: displayProjectDir, cdCommand } =
    resolveProjectDirectoryGuidance({ absoluteProjectDir });
  const checkedProjectDir = validateProjectDirectory({
    absoluteProjectDir,
    displayProjectDir,
  });

  // 2. Resolve scaffold target
  const project = await resolveProject(scaffoldSelector);
  if (!project) {
    p.cancel("Project creation cancelled.");
    process.exit(0);
  }

  const stdinIsTTY = process.stdin.isTTY;
  let installSkills = resolveSkillsInstall({
    ...(opts.skills !== undefined && { skills: opts.skills }),
    stdinIsTTY,
  });
  if (installSkills === undefined) {
    const result = await p.confirm({
      message: "Add assistant-ui agent skills for AI coding assistants?",
      initialValue: true,
    });

    if (p.isCancel(result)) {
      p.cancel("Project creation cancelled.");
      process.exit(0);
    }

    installSkills = result;
  }

  logger.info(`Creating project from ${project.category}: ${project.label}`);
  logger.break();

  const pm = await resolvePackageManagerForCwd(
    path.dirname(absoluteProjectDir),
    resolvePackageManager(opts),
  );

  const { resetProjectDir, cleanupOnExit, disarmCleanup } =
    createProjectCleanup({ absoluteProjectDir, checkedProjectDir });

  try {
    let transformResult: TransformResult;
    try {
      transformResult = await downloadAndTransformProject({
        project,
        absoluteProjectDir,
        localSourceRoot,
        refPromise,
        skipInstall: opts.skipInstall,
        pm,
        resetProjectDir,
      });

      if (installSkills && !transformResult.dependencyInstallFailure) {
        await addAgentSkills({ absoluteProjectDir, pm, stdinIsTTY });
      }
    } catch (err) {
      // Clean up partially created project directory
      cleanupOnExit();
      disarmCleanup();
      throw err;
    }

    if (transformResult.dependencyInstallFailure) {
      disarmCleanup();
      logDependencyInstallFailed({
        absoluteProjectDir,
        displayProjectDir,
        cdCommand,
        pm,
        transformResult,
        laterCommands: [
          ...(scaffoldSelector.preset
            ? [presetCommand(scaffoldSelector.preset, pm)]
            : []),
          ...(installSkills ? [skillsCommand(pm, stdinIsTTY)] : []),
        ],
      });
      process.exitCode = 1;
      return;
    }

    if (transformResult.registryInstallFailure) {
      disarmCleanup();
      logger.break();
      logger.error("Project created with missing components.");
      logger.info("Retry the component install with:");
      logger.info(`  ${cdCommand}`);
      logger.info(`  ${transformResult.registryInstallFailure.retryCommand}`);
      if (scaffoldSelector.preset)
        logger.info(`  ${presetCommand(scaffoldSelector.preset, pm)}`);
      process.exit(1);
    }

    // 6. Apply preset if provided
    if (scaffoldSelector.preset) {
      await applyPreset({
        preset: scaffoldSelector.preset,
        absoluteProjectDir,
        pm,
      });
    }

    // 7. Format files the CLI and shadcn wrote so lint passes out of the box
    await formatCreatedProject({
      absoluteProjectDir,
      pm,
      skipInstall: opts.skipInstall,
    });

    disarmCleanup();

    logProjectCreated({
      absoluteProjectDir,
      cdCommand,
      pm,
      skipInstall: opts.skipInstall,
      transformResult,
    });
  } catch (error) {
    if (error instanceof SpawnSignalError) {
      cleanupOnExit();
      disarmCleanup();
      throw error;
    }
    if (error instanceof SpawnExitError) {
      logger.error(`Project creation failed with code ${error.code}`);
      process.exit(error.code);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Failed to create project: ${message}`);
    process.exit(1);
  }
}
