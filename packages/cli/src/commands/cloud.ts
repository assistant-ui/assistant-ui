import { Command, Option } from "commander";
import * as p from "@clack/prompts";
import { fetchProjects } from "aui-auth/accounts";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeTerminalText } from "setup-agent/internal";
import {
  cloudAccessToken,
  cloudAuthConfig,
  loginToCloud,
  logoutFromCloud,
  openBrowser,
  savedCloudAccessToken,
  validateCloudUrl,
} from "../lib/cloud-auth";
import { fetchOrganizations } from "../lib/cloud-organizations";
import { runCloudCommand, sendCloudCommand } from "../lib/cloud-remote";
import {
  findCloudProjectDefaults,
  readCloudProjectConfig,
  mergeCloudEnvironment,
  readOptionalFile,
  writeCloudProjectConfig,
} from "../lib/cloud-config";
import {
  provisionCloudHarness,
  resolveProvisionRequest,
} from "../lib/cloud-provision";
import { logger } from "../lib/utils/logger";
import { create } from "./create";

class SetupCancelled extends Error {}

const answer = <T>(value: T | symbol): Exclude<T, symbol> => {
  if (p.isCancel(value)) throw new SetupCancelled();
  return value as Exclude<T, symbol>;
};

type SetupOptions = {
  org?: string;
  newOrg?: string;
  project?: string;
  newProject?: string;
  name?: string;
  harnessName?: string;
  backendUrl: string;
  apiUrl: string;
  accessCode?: string;
  setupUrl?: string;
  open?: boolean;
  yes?: boolean;
  skipInstall?: boolean;
  useNpm?: boolean;
  usePnpm?: boolean;
  useYarn?: boolean;
  useBun?: boolean;
  debugSourceRoot?: string;
};

const selectResource = async <
  T extends { id: string; slug: string; name: string },
>(
  resources: T[],
  selected: string | undefined,
  kind: string,
  yes: boolean,
): Promise<T | null> => {
  if (selected) {
    const resource = resources.find(
      ({ id, slug }) => selected === id || selected === slug,
    );
    if (!resource)
      throw new Error(`${kind} "${selected}" was not found in your account.`);
    return resource;
  }
  if (resources.length === 0) return null;
  if (resources.length === 1) return resources[0]!;
  if (yes)
    throw new Error(
      `Choose a ${kind.toLowerCase()} with --${kind.toLowerCase()} when using --yes.`,
    );
  const id = answer(
    await p.select({
      message: `Choose a ${kind.toLowerCase()}`,
      options: resources.map((resource) => ({
        value: resource.id,
        label: sanitizeTerminalText(`${resource.name} (${resource.slug})`),
      })),
    }),
  );
  return resources.find((resource) => resource.id === id)!;
};

type SetupResource = { id: string; slug: string; name: string };

/**
 * Runs a Cloud command for setup and returns its `--json` output, so setup
 * creates organizations and projects with the same checks and audit rows as
 * `assistant-ui cloud orgs create` and `projects create`.
 */
const cloudJson = async <T>(
  apiUrl: string,
  token: string,
  args: string[],
): Promise<{ ok: true; value: T } | { ok: false; message: string }> => {
  const response = await sendCloudCommand(apiUrl, [...args, "--json"], token);
  if (response.exitCode !== 0)
    return {
      ok: false,
      message:
        sanitizeTerminalText(response.stderr ?? "").trim() ||
        `${args.join(" ")} failed.`,
    };
  let value: unknown;
  try {
    value = JSON.parse(response.stdout ?? "");
  } catch {
    value = null;
  }
  const resource = value as Partial<SetupResource> | null;
  if (
    !resource ||
    !(["id", "slug", "name"] as const).every(
      (key) => typeof resource[key] === "string" && resource[key].trim() !== "",
    )
  )
    return {
      ok: false,
      message: `Unexpected response from \`${args.join(" ")} --json\`. Update assistant-ui and try again.`,
    };
  return { ok: true, value: value as T };
};

const projectSlug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const organizationForSetup = async (
  issuer: string,
  token: string,
  options: SetupOptions,
): Promise<SetupResource> => {
  const organizations = await fetchOrganizations({ issuer }, token);
  if (!options.newOrg) {
    const existing = await selectResource(
      organizations,
      options.org,
      "Org",
      !!options.yes,
    );
    if (existing) return existing;
  }
  const slug =
    options.newOrg ??
    (options.yes
      ? undefined
      : answer(
          await p.text({
            message: "Choose a slug for your new organization",
            validate: (value) =>
              /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value ?? "")
                ? undefined
                : "Use lowercase letters, numbers, and hyphens.",
          }),
        ));
  if (!slug)
    throw new Error(
      "No organizations found. Pass --new-org <slug> to create one.",
    );
  const existing = organizations.find(
    (organization) => organization.slug === slug,
  );
  if (existing) return existing;
  const created = await cloudJson<SetupResource>(options.apiUrl, token, [
    "orgs",
    "create",
    slug,
    "--name",
    options.name ?? slug,
  ]);
  if (!created.ok)
    throw new Error(`Could not create organization: ${created.message}`);
  return created.value;
};

const projectForSetup = async (
  issuer: string,
  token: string,
  organization: SetupResource,
  directory: string,
  options: SetupOptions,
): Promise<SetupResource> => {
  const projects = await fetchProjects({ issuer }, token, {
    id: organization.id,
  });
  if (!options.newProject) {
    const existing = await selectResource(
      projects,
      options.project,
      "Project",
      !!options.yes,
    );
    if (existing) return existing;
  }
  const slug = options.newProject ?? projectSlug(path.basename(directory));
  if (!slug)
    throw new Error("Choose a project slug with --new-project <slug>.");
  const existing = projects.find((project) => project.slug === slug);
  if (existing) return existing;
  const created = await cloudJson<SetupResource>(options.apiUrl, token, [
    "projects",
    "create",
    slug,
    "--name",
    options.name ?? path.basename(directory),
    "--org",
    organization.id,
  ]);
  if (!created.ok) {
    if (/already exists/.test(created.message))
      throw new Error(
        `Project slug "${slug}" already exists. Select it with --project or choose another slug.`,
      );
    throw new Error(`Could not create project: ${created.message}`);
  }
  return created.value;
};

const scaffoldCloudProject = async (
  directory: string,
  options: SetupOptions,
): Promise<void> => {
  try {
    await access(path.join(directory, "package.json"));
    const marker = JSON.parse(
      await readFile(
        path.join(directory, ".assistant-ui", "template.json"),
        "utf8",
      ),
    ) as { template?: string };
    if (marker.template !== "cloud-harness")
      throw new Error(
        "This directory is not a cloud-harness app. Use a new directory.",
      );
    return;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    if (await readOptionalFile(path.join(directory, "package.json"))) {
      throw new Error(
        "This directory already contains an app. Use a new directory for the multiplayer scaffold.",
      );
    }
  }
  const packageRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../..",
  );
  const args = [
    directory,
    "--template",
    "cloud-harness",
    "--no-skills",
    "--debug-source-root",
    options.debugSourceRoot ?? packageRoot,
  ];
  if (options.skipInstall) args.push("--skip-install");
  for (const flag of ["useNpm", "usePnpm", "useYarn", "useBun"] as const) {
    if (options[flag]) args.push(`--use-${flag.slice(3).toLowerCase()}`);
  }
  await create.parseAsync(args, { from: "user" });
  // create reports a failed dependency install this way, so its output can drain.
  if (process.exitCode)
    throw new Error(
      "Cloud setup stopped because the app's dependencies are not installed. Finish the steps above, then run cloud setup again.",
    );
};

export const setupCloud = async (
  directory: string,
  options: SetupOptions,
): Promise<void> => {
  if (options.org && options.newOrg)
    throw new Error("Choose --org or --new-org.");
  if (options.project && options.newProject)
    throw new Error("Choose --project or --new-project.");
  validateCloudUrl(options.apiUrl);
  const backend = new URL(options.backendUrl);
  if (backend.username || backend.password || backend.search || backend.hash)
    throw new Error(
      "Backend URLs must not include credentials, queries, or fragments.",
    );
  if (
    options.newOrg !== undefined &&
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(options.newOrg)
  )
    throw new Error(
      "Organization slugs must use lowercase letters, numbers, and hyphens.",
    );
  try {
    validateCloudUrl(backend.href);
  } catch {
    throw new Error(
      "Use an HTTPS backend URL or an HTTP localhost URL for development.",
    );
  }
  const target = path.resolve(directory);
  const previous = await readCloudProjectConfig(target);
  if (previous) {
    if (previous.backendUrl !== backend.href)
      throw new Error(
        "This harness is configured for another backend URL. Update its backend allowlist in the Cloud dashboard and the backendUrl in .assistant-ui/cloud.json before rerunning setup, or use a new directory.",
      );
    if (
      (options.project &&
        options.project !== previous.projectId &&
        options.project !== previous.projectSlug) ||
      (options.newProject && options.newProject !== previous.projectSlug) ||
      (options.org &&
        options.org !== previous.organizationId &&
        options.org !== previous.organizationSlug) ||
      (options.newOrg && options.newOrg !== previous.organizationSlug)
    )
      throw new Error(
        "This directory is already configured for another organization or project. Use a new directory.",
      );
    const environment = await readOptionalFile(path.join(target, ".env.local"));
    if (!/^\s*(?:export\s+)?ASSISTANT_API_KEY\s*=\s*.+/m.test(environment))
      throw new Error(
        "This project is configured but its .env.local API key is missing. Restore it before running setup again.",
      );
    const expected = mergeCloudEnvironment(environment, {
      NEXT_PUBLIC_ASSISTANT_BASE_URL: previous.apiOrigin,
      NEXT_PUBLIC_ASSISTANT_HARNESS_URL: previous.harnessOrigin,
      NEXT_PUBLIC_ASSISTANT_WORKSPACE_ID: previous.workspaceId,
    });
    if (expected !== environment)
      throw new Error(
        "Cloud settings are missing from .env.local. Restore them before running setup again.",
      );
    logger.success(
      sanitizeTerminalText(
        `Already configured: ${previous.projectSlug} / ${previous.harnessId}`,
      ),
    );
    return;
  }
  const auth = cloudAuthConfig();
  const token = await cloudAccessToken(auth, {
    noOpen: options.open === false,
    ...(options.setupUrl && { setupUrl: options.setupUrl }),
    print: logger.info,
  });
  const organization = await organizationForSetup(auth.issuer, token, options);
  const project = await projectForSetup(
    auth.issuer,
    token,
    organization,
    target,
    options,
  );
  await scaffoldCloudProject(target, options);
  const accessCode =
    options.accessCode ??
    process.env.ASSISTANT_UI_ACCESS_CODE ??
    (options.yes
      ? undefined
      : answer(
          await p.password({
            message:
              "Hackathon access code (leave empty if your plan includes harnesses)",
          }),
        ));
  const request = await resolveProvisionRequest(
    target,
    {
      org_id: organization.id,
      project_id: project.id,
      harness_name: options.harnessName ?? `${project.name} chat`,
      backend_urls: backend.protocol === "http:" ? [] : [backend.href],
      allow_localhost: backend.protocol === "http:",
    },
    accessCode,
  );
  const result = await provisionCloudHarness(options.apiUrl, token, request);
  await writeCloudProjectConfig(
    target,
    {
      organizationId: organization.id,
      organizationSlug: organization.slug,
      projectId: result.project_id,
      projectSlug: project.slug,
      harnessId: result.harness_id,
      harnessOrigin: result.harness_origin,
      apiOrigin: result.api_origin,
      workspaceId: result.workspace_id,
      backendUrl: backend.href,
    },
    result.api_key,
  );
  logger.success(
    sanitizeTerminalText(`Multiplayer chat configured for ${project.name}.`),
  );
  logger.info(`Project: ${target}`);
  logger.info(
    "Add OPENAI_API_KEY to .env.local, then start the app with your package manager's dev command.",
  );
  logger.info(
    backend.protocol === "http:"
      ? `Open ${backend.origin}/#main in two browser windows to try shared chat. Deploy or expose the app to share it with teammates.`
      : 'Open your deployed app and use "Share this chat" to invite teammates to the same conversation.',
  );
};

const DEFAULT_CLOUD_URL = "https://cloud.assistant-ui.com";

export const cloud = new Command()
  .name("cloud")
  .description("manage Assistant Cloud (run `assistant-ui cloud help`)")
  .helpOption(false)
  .helpCommand(false)
  // `cloud login --no-open` is login's own flag; `cloud <remote> --no-open`
  // is this one; Commander forwards tokens after `--` without the separator.
  .enablePositionalOptions()
  .option("--no-open", "print dashboard links without opening a browser")
  .argument("[command...]")
  .allowUnknownOption()
  .allowExcessArguments()
  .action(async (args: string[], options: { open?: boolean }) => {
    // The server's help knows the local commands only by name; their flags
    // live here, so `help <local command>` is answered on this machine.
    const local =
      args[0] === "help" && args.length === 2
        ? cloud.commands.find((command) => command.name() === args[1])
        : undefined;
    if (local) {
      process.stdout.write(local.helpInformation());
      return;
    }
    process.exitCode = await runCloudCommand(args, {
      cloudUrl: process.env.ASSISTANT_UI_CLOUD_URL ?? DEFAULT_CLOUD_URL,
      accessToken: () => savedCloudAccessToken(cloudAuthConfig()),
      defaults: () => findCloudProjectDefaults(process.cwd()),
      interactive:
        !!process.stdin.isTTY && !!process.stderr.isTTY && !process.env.CI,
      noOpen: options.open === false,
      openUrl: openBrowser,
      stdout: (text) => process.stdout.write(text),
      stderr: (text) => process.stderr.write(text),
    });
  })
  .addCommand(
    new Command("login")
      .description("sign in to Assistant Cloud using your browser")
      .option(
        "--no-open",
        "print the device sign-in URL without opening a browser",
      )
      .option(
        "--setup-url <url>",
        "show device sign-in in an active setup wizard",
      )
      .action(async (options: { open?: boolean; setupUrl?: string }) => {
        await loginToCloud(cloudAuthConfig(), {
          noOpen: options.open === false,
          ...(options.setupUrl && { setupUrl: options.setupUrl }),
          print: logger.info,
        });
      }),
  )
  .addCommand(
    new Command("logout")
      .description("revoke your CLI login and remove saved credentials")
      .action(async () => {
        await logoutFromCloud(cloudAuthConfig());
        logger.success("Signed out.");
      }),
  )
  .addCommand(
    new Command("setup")
      .description("create a shared AI chat and provision its cloud harness")
      .argument("[directory]", "new project directory", "multiplayer-chat")
      .option("--org <id-or-slug>", "use an existing organization")
      .option("--new-org <slug>", "create an organization")
      .option("--project <id-or-slug>", "use an existing project")
      .option("--new-project <slug>", "create a project")
      .option("--name <name>", "display name for a new project or organization")
      .option("--harness-name <name>", "name for the multiplayer harness")
      .option(
        "--backend-url <url>",
        "absolute URL of the app's chat route",
        "http://localhost:3000/api/chat",
      )
      .option(
        "--api-url <url>",
        "Assistant Cloud management URL",
        process.env.ASSISTANT_UI_CLOUD_URL ?? DEFAULT_CLOUD_URL,
      )
      .option(
        "--access-code <code>",
        "redeem your hackathon harness access code",
      )
      .option(
        "--no-open",
        "print the device sign-in URL without opening a browser",
      )
      .option(
        "--setup-url <url>",
        "show device sign-in in an active setup wizard",
      )
      .option("--yes", "skip prompts; select resources with flags")
      .option("--skip-install", "skip installing scaffold dependencies")
      .option("--use-npm", "install with npm")
      .option("--use-pnpm", "install with pnpm")
      .option("--use-yarn", "install with yarn")
      .option("--use-bun", "install with bun")
      .addOption(
        new Option(
          "--debug-source-root <path>",
          "local assistant-ui source root",
        ).hideHelp(),
      )
      .action(async (directory: string, options: SetupOptions) => {
        try {
          await setupCloud(directory, options);
        } catch (error) {
          if (!(error instanceof SetupCancelled)) throw error;
          p.cancel("Cloud setup cancelled. Rerun the same command to resume.");
        }
      }),
  );
