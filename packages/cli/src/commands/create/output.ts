import fs from "node:fs";
import path from "node:path";
import { logger } from "../../lib/utils/logger";
import {
  resolveFormatCommand,
  type TransformResult,
} from "../../lib/create-project";
import type { PackageManagerName } from "../../lib/utils/package-manager";

function logInstallCommands(params: {
  absoluteProjectDir: string;
  pm: PackageManagerName;
  transformResult: TransformResult;
  laterCommands?: string[];
}) {
  const {
    absoluteProjectDir,
    pm,
    transformResult,
    laterCommands = [],
  } = params;
  logger.info(`  ${pm} install`);
  if (transformResult.registryInstallCommand) {
    logger.info(`  ${transformResult.registryInstallCommand}`);
  }
  for (const command of laterCommands) logger.info(`  ${command}`);
  const formatCommand = resolveFormatCommand(absoluteProjectDir, pm);
  if (formatCommand) {
    logger.info(`  ${formatCommand[0]} ${formatCommand[1].join(" ")}`);
  }
}

export function logDependencyInstallFailed(params: {
  absoluteProjectDir: string;
  displayProjectDir: string;
  cdCommand: string;
  pm: PackageManagerName;
  transformResult: TransformResult;
  laterCommands?: string[];
}) {
  const { displayProjectDir, cdCommand, transformResult } = params;
  logger.break();
  logger.error(
    `Project created, but its dependencies are not installed: ${transformResult.dependencyInstallFailure?.message}`,
  );
  logger.info(
    `The folder is kept. Follow the advice above in ${displayProjectDir}, then finish with:`,
  );
  logger.info(`  ${cdCommand}`);
  logInstallCommands(params);
  logger.info(
    "To start over with 'create' instead, delete the folder's contents first.",
  );
}

export function logProjectCreated(params: {
  absoluteProjectDir: string;
  cdCommand: string;
  pm: PackageManagerName;
  skipInstall: boolean | undefined;
  transformResult: TransformResult;
}) {
  const { absoluteProjectDir, cdCommand, pm, skipInstall, transformResult } =
    params;

  logger.break();
  logger.success("Project created successfully!");
  logger.break();
  const runCmd = pm === "npm" ? "npm run" : pm;
  let devScript = "dev";
  let envFile = ".env.local";
  let isVSCodeExtension = false;
  try {
    const scaffoldedPkg = JSON.parse(
      fs.readFileSync(path.join(absoluteProjectDir, "package.json"), "utf-8"),
    );
    devScript = scaffoldedPkg.scripts?.dev
      ? "dev"
      : scaffoldedPkg.scripts?.start
        ? "start"
        : "dev";
    envFile = scaffoldedPkg.dependencies?.next ? ".env.local" : ".env";
    isVSCodeExtension = Boolean(scaffoldedPkg.engines?.vscode);
  } catch {
    // Fall back to defaults if package.json cannot be read
  }

  logger.info("Next steps:");
  logger.info(`  ${cdCommand}`);
  if (skipInstall) {
    logInstallCommands({ absoluteProjectDir, pm, transformResult });
  }
  if (isVSCodeExtension) {
    logger.info("  code .");
    logger.info("  # Press F5 to run the extension");
  } else {
    logger.info(`  # Set up your environment variables in ${envFile}`);
    logger.info(`  ${runCmd} ${devScript}`);
  }
}
