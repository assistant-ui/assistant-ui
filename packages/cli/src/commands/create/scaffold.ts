import fs from "node:fs";
import path from "node:path";
import { logger } from "../../lib/utils/logger";
import {
  cleanupPendingProjectDownloads,
  downloadProject,
  formatProject,
  isSameDirectory,
  scaffoldProject,
  transformProject,
  type TransformResult,
} from "../../lib/create-project";
import {
  hasActiveSpawn,
  runSpawn,
  SpawnSignalError,
} from "../../lib/run-spawn";
import {
  dlxCommand,
  SHADCN_PACKAGE,
  type PackageManagerName,
} from "../../lib/utils/package-manager";
import { buildSkillsAddCommand } from "../../lib/agent-skill";
import type { ProjectMetadata } from "./metadata";
import { quoteForShell } from "./project-directory";
import { resolvePresetUrl } from "./selection";

export function createProjectCleanup(params: {
  absoluteProjectDir: string;
  checkedProjectDir: fs.Stats | undefined;
}) {
  const { absoluteProjectDir, checkedProjectDir } = params;

  // Clean up partial project directory on unexpected exit (e.g. Ctrl+C)
  const resetProjectDir = () => {
    if (checkedProjectDir === undefined) {
      fs.rmSync(absoluteProjectDir, { recursive: true, force: true });
      return;
    }
    // Only the directory checked above is emptied, never one swapped in
    // at its path since.
    if (!isSameDirectory(absoluteProjectDir, checkedProjectDir)) return;
    for (const entry of fs.readdirSync(absoluteProjectDir)) {
      fs.rmSync(path.join(absoluteProjectDir, entry), {
        recursive: true,
        force: true,
      });
    }
  };
  let cleanupArmed = true;
  const cleanupOnExit = () => {
    if (!cleanupArmed) return;
    cleanupArmed = false;
    resetProjectDir();
  };
  const disarmCleanup = () => {
    cleanupArmed = false;
    process.removeListener("exit", cleanupOnExit);
    process.removeListener("SIGINT", cleanupOnSignal);
    process.removeListener("SIGTERM", cleanupOnSignal);
  };
  // Node emits no "exit" when a signal kills the process. An in-flight
  // runSpawn forwards the signal itself, so cleanup runs on the error path
  // once the child is reaped rather than while it is still writing.
  const cleanupOnSignal = (signal: NodeJS.Signals) => {
    if (hasActiveSpawn()) return;
    cleanupPendingProjectDownloads();
    cleanupOnExit();
    disarmCleanup();
    process.kill(process.pid, signal);
  };

  process.once("exit", cleanupOnExit);
  process.on("SIGINT", cleanupOnSignal);
  process.on("SIGTERM", cleanupOnSignal);

  return { resetProjectDir, cleanupOnExit, disarmCleanup };
}

export async function downloadAndTransformProject(params: {
  project: ProjectMetadata;
  absoluteProjectDir: string;
  localSourceRoot: string | undefined;
  refPromise: Promise<string | undefined>;
  skipInstall: boolean | undefined;
  pm: PackageManagerName;
  resetProjectDir: () => void;
}): Promise<TransformResult> {
  const {
    project,
    absoluteProjectDir,
    localSourceRoot,
    refPromise,
    skipInstall,
    pm,
    resetProjectDir,
  } = params;

  // 3. Resolve latest release ref (started before prompts)
  if (!localSourceRoot) {
    logger.step("Resolving latest release...");
  }
  const ref = await refPromise;
  if (!localSourceRoot && !ref) {
    logger.warn("Could not resolve latest release, downloading from HEAD");
  }

  // 4. Scaffold project
  logger.step(
    localSourceRoot
      ? `Copying project from local source: ${localSourceRoot}`
      : "Downloading project...",
  );
  const source = localSourceRoot
    ? { kind: "local" as const, rootDir: localSourceRoot }
    : {
        kind: "github" as const,
        ref,
      };
  await scaffoldProject(project.path, absoluteProjectDir, source);

  // If the template didn't exist at the release tag, retry from HEAD
  if (
    !localSourceRoot &&
    ref &&
    !fs.existsSync(path.join(absoluteProjectDir, "package.json"))
  ) {
    resetProjectDir();
    logger.warn("Template not found at release tag, downloading from HEAD");
    await downloadProject(project.path, absoluteProjectDir);
  }

  // 5. Run transform pipeline
  return transformProject(absoluteProjectDir, {
    hasLocalComponents: project.hasLocalComponents,
    ...(skipInstall !== undefined && { skipInstall }),
    packageManager: pm,
  });
}

export function skillsCommand(
  pm: PackageManagerName,
  stdinIsTTY: boolean,
): string {
  const [command, args] = buildSkillsAddCommand(pm, { stdinIsTTY });
  return [command, ...args].join(" ");
}

export async function addAgentSkills(params: {
  absoluteProjectDir: string;
  pm: PackageManagerName;
  stdinIsTTY: boolean;
}) {
  const { absoluteProjectDir, pm, stdinIsTTY } = params;
  logger.step("Adding assistant-ui agent skills...");
  const [skillsCmd, skillsArgs] = buildSkillsAddCommand(pm, {
    stdinIsTTY,
    cwd: absoluteProjectDir,
  });
  try {
    await runSpawn(skillsCmd, skillsArgs, absoluteProjectDir);
  } catch (error) {
    if (error instanceof SpawnSignalError) throw error;
    logger.warn(
      `Could not add assistant-ui agent skills. You can add them later with:\n  ${skillsCommand(pm, stdinIsTTY)}`,
    );
  }
}

export function presetCommand(
  preset: string,
  pm: PackageManagerName,
  platform: NodeJS.Platform = process.platform,
): string {
  const [dlxCmd, dlxArgs] = dlxCommand(pm);
  const url = resolvePresetUrl(preset);
  // cmd expands %VAR% and PowerShell $() inside double quotes, so a URL with
  // such characters is left for the user to fill in.
  const isPrintable =
    platform !== "win32" || /^[\w@.:/\\+?=&,;~#-]+$/.test(url);
  return [
    dlxCmd,
    ...dlxArgs,
    SHADCN_PACKAGE,
    "add",
    isPrintable ? quoteForShell(url, platform) : "YOUR_PRESET_URL",
  ].join(" ");
}

export async function applyPreset(params: {
  preset: string;
  absoluteProjectDir: string;
  pm: PackageManagerName;
}) {
  const { preset, absoluteProjectDir, pm } = params;
  const presetUrl = resolvePresetUrl(preset);
  logger.info("Applying preset configuration...");
  logger.break();
  const [dlxCmd, dlxArgs] = dlxCommand(pm, absoluteProjectDir);
  try {
    await runSpawn(
      dlxCmd,
      [...dlxArgs, SHADCN_PACKAGE, "add", "--yes", "--overwrite", presetUrl],
      absoluteProjectDir,
    );
  } catch (error) {
    if (error instanceof SpawnSignalError) throw error;
    logger.warn(
      `Preset application failed. You can retry manually with:\n  ${presetCommand(preset, pm)}`,
    );
  }
}

export async function formatCreatedProject(params: {
  absoluteProjectDir: string;
  pm: PackageManagerName;
  skipInstall: boolean | undefined;
}) {
  const { absoluteProjectDir, pm, skipInstall } = params;
  if (!skipInstall) {
    await formatProject(absoluteProjectDir, pm);
  }
}
