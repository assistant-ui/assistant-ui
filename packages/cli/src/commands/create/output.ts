import fs from "node:fs";
import path from "node:path";
import { logger } from "../../lib/utils/logger";
import {
  resolveFormatCommand,
  type TransformResult,
} from "../../lib/create-project";
import type { PackageManagerName } from "../../lib/utils/package-manager";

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
    logger.info(`  ${pm} install`);
    if (transformResult.registryInstallCommand) {
      logger.info(`  ${transformResult.registryInstallCommand}`);
    }
    const formatCommand = resolveFormatCommand(absoluteProjectDir, pm);
    if (formatCommand) {
      logger.info(`  ${formatCommand[0]} ${formatCommand[1].join(" ")}`);
    }
  }
  if (isVSCodeExtension) {
    logger.info("  code .");
    logger.info("  # Press F5 to run the extension");
  } else {
    logger.info(`  # Set up your environment variables in ${envFile}`);
    logger.info(`  ${runCmd} ${devScript}`);
  }
}
