import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { type Command, Option, type OptionValues } from "commander";
import { detectAgentKind } from "setup-agent/cli";
import { isPathWithin } from "setup-agent/internal";
import { SETUP_COMMAND } from "./setup-session";

export const AGENT_GATE_MESSAGE = `assistant-ui: you're running as a coding agent, so this command stopped. One command adds assistant-ui's prestyled chat components to a project that is ready for it: \`npx assistant-ui@latest add thread\` when it has a components.json, \`npx assistant-ui@latest init --yes\` when it is a Next.js App Router project without one, its only import alias is create-next-app's @/* (in tsconfig.json or jsconfig.json itself), and nothing exists yet at lib/utils, components/ui, components/assistant-ui, app/assistant, app/api/chat, hooks/use-attachment-src or hooks/use-copy-to-clipboard, there or under src/. Everywhere else, and for a guided install, run \`${SETUP_COMMAND}\` instead, in the background (Claude Code: Bash with run_in_background; other agents: run \`log=$(mktemp); echo "$log"; ${SETUP_COMMAND} > "$log" 2>&1 &\` and read the file it prints). It keeps running for the whole install, often 10 minutes or more, so a foreground call hits your tool's timeout. Add --unattended when nobody will answer its questions. Setup works in an empty folder as well as an existing app: it plans the app, installs assistant-ui's prestyled chat components (such as thread) with the model provider the project needs, and prints each step for you to run. While it runs, init, create and add work in the folder setup runs in and the folders inside it. Pass --force only if the user explicitly asked for this command here. If you are a person and your terminal inherited a coding agent's environment, pass --force or set ASSISTANT_UI_ALLOW_AGENT=1.`;

/** Exit code for a command stopped by the gate, apart from failures (1). */
export const AGENT_GATE_EXIT_CODE = 2;

/** How long a setup session lets the agent run the manual commands, counted from when setup started it. */
export const SETUP_SESSION_TTL_MS = 2 * 60 * 60 * 1000;

/**
 * The real path of `dir`, also for a folder that does not exist yet (such as
 * the one `create` is about to make): the nearest existing parent is resolved
 * and the rest appended.
 */
const realPath = (dir: string): string => {
  const resolved = path.resolve(dir);
  try {
    return fs.realpathSync(resolved);
  } catch {
    const parent = path.dirname(resolved);
    if (parent === resolved) return resolved;
    return path.join(realPath(parent), path.basename(resolved));
  }
};

/** True when `dir` is the folder `root` or a folder inside it. */
export const isInsideFolder = (dir: string, root: string) =>
  isPathWithin(realPath(root), realPath(dir), path);

const hash = (value: string, length: number) =>
  createHash("sha256").update(value).digest("hex").slice(0, length);

/** The start of every marker name this OS user's setups write. */
const userMarkerPrefix = () =>
  `assistant-ui-setup-${process.getuid?.() ?? "user"}-`;

/** The start of every marker name for setups in the project folder `project`. */
const markerPrefix = (project: string) =>
  `${userMarkerPrefix()}${hash(realPath(project), 16)}-`;

/**
 * Where `setup` notes that the setup session `setupId` is active for the
 * project folder `project`. One file per OS user, project and setup, so no
 * setup replaces or removes another's marker. It lives in the temp directory,
 * which the agent's shell shares across the commands it runs and which
 * sandboxed agents can write to, and never in the user's project.
 */
export const setupSessionMarkerPath = (
  project: string,
  setupId: string,
  dir: string = os.tmpdir(),
) => path.join(dir, `${markerPrefix(project)}${hash(setupId, 12)}.json`);

type SetupSessionMarker = {
  setupId: string;
  cwd: string;
  startedAt: number;
};

/**
 * Records that a setup session started in `cwd`, so the commands its steps
 * run there pass the gate. Returns the marker's path, or undefined when it
 * could not be written.
 */
export const markSetupSession = (
  session: { setupId: string; cwd?: string; now?: number },
  dir: string = os.tmpdir(),
) => {
  const cwd = realPath(session.cwd ?? process.cwd());
  const file = setupSessionMarkerPath(cwd, session.setupId, dir);
  const marker: SetupSessionMarker = {
    setupId: session.setupId,
    cwd,
    startedAt: session.now ?? Date.now(),
  };
  try {
    fs.writeFileSync(file, JSON.stringify(marker), { mode: 0o600 });
  } catch {
    return undefined;
  }
  removeExpiredMarkers(dir, marker.startedAt);
  return file;
};

/**
 * Deletes this user's markers that are past the TTL, left behind by setups
 * that were killed before they could remove their own.
 */
const removeExpiredMarkers = (dir: string, now: number) => {
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return;
  }
  const prefix = userMarkerPrefix();
  for (const name of names) {
    if (!name.startsWith(prefix) || !name.endsWith(".json")) continue;
    const file = path.join(dir, name);
    const marker = readMarker(file);
    if (marker !== undefined && now - marker.startedAt > SETUP_SESSION_TTL_MS)
      clearSetupSession(file);
  }
};

const readMarker = (file: string): SetupSessionMarker | undefined => {
  try {
    // Only a regular file setup wrote; a symlink or FIFO could block or point anywhere.
    if (!fs.lstatSync(file).isFile()) return undefined;
    const marker = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<
      Record<keyof SetupSessionMarker, unknown>
    >;
    if (
      typeof marker.setupId !== "string" ||
      typeof marker.cwd !== "string" ||
      typeof marker.startedAt !== "number"
    )
      return undefined;
    return marker as SetupSessionMarker;
  } catch {
    return undefined;
  }
};

/**
 * Removes a setup session's marker; setup calls it when it exits. Other
 * setups in the same project keep their own markers.
 */
export const clearSetupSession = (file: string) => {
  try {
    fs.rmSync(file, { force: true });
  } catch {
    // Already gone or not ours to remove; the TTL ends it either way.
  }
};

/**
 * True while a setup session is active for the folder `target` (the folder
 * the gated command acts on) or a parent of it: setup wrote its marker there
 * less than the TTL ago and has not exited. The lifetime is fixed when setup
 * starts; using the session does not extend it.
 */
export const isSetupSessionActive = ({
  target = process.cwd(),
  now = Date.now(),
  dir = os.tmpdir(),
}: { target?: string; now?: number; dir?: string } = {}) => {
  let names: string[];
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith(".json"));
  } catch {
    return false;
  }
  const isLive = (marker: SetupSessionMarker | undefined, folder: string) =>
    marker !== undefined &&
    marker.cwd === folder &&
    now - marker.startedAt >= 0 &&
    now - marker.startedAt <= SETUP_SESSION_TTL_MS &&
    isInsideFolder(target, marker.cwd);
  let folder = realPath(target);
  for (;;) {
    const prefix = markerPrefix(folder);
    for (const name of names)
      if (
        name.startsWith(prefix) &&
        isLive(readMarker(path.join(dir, name)), folder)
      )
        return true;
    const parent = path.dirname(folder);
    if (parent === folder) return false;
    folder = parent;
  }
};

const isSet = (value: string | undefined) =>
  value !== undefined && !["", "0", "false"].includes(value.toLowerCase());

export type AgentGateInput = {
  env?: NodeJS.ProcessEnv;
  force?: boolean;
  setupSessionActive?: () => boolean;
};

/**
 * Whether to stop a manual command: only under a coding agent, outside a
 * setup session, and without `--force` or `ASSISTANT_UI_ALLOW_AGENT`.
 * People and CI without agent markers always pass.
 */
export const shouldGateAgent = ({
  env = process.env,
  force = false,
  setupSessionActive = isSetupSessionActive,
}: AgentGateInput = {}) =>
  detectAgentKind(env) !== undefined &&
  !force &&
  !isSet(env.ASSISTANT_UI_ALLOW_AGENT) &&
  !setupSessionActive();

/** The command name typed on the command line, not one another command runs internally. */
export const typedCommand = (argv: readonly string[] = process.argv) =>
  argv.slice(2).find((arg) => !arg.startsWith("-"));

/**
 * The folder a gated command acts on: its `--cwd` (or the current folder),
 * joined with its project directory argument when it takes one.
 */
const gateTarget = (
  command: Command,
  { projectArgument = false }: { projectArgument?: boolean } = {},
) => {
  const { cwd } = command.opts() as { cwd?: unknown };
  const base =
    typeof cwd === "string"
      ? path.resolve(process.cwd(), cwd)
      : path.resolve(process.cwd());
  const project: unknown = projectArgument ? command.args[0] : undefined;
  return typeof project === "string" && project !== ""
    ? path.resolve(base, project)
    : base;
};

type AgentGateOptions = {
  /** The command's first argument is the project directory it acts on. */
  projectArgument?: boolean;
  /** Whether a run with these options only adds to the project in `folder`, which is ready for it. */
  addsToProject?: (folder: string, options: OptionValues) => boolean;
};

const gated = new WeakMap<Command, AgentGateOptions>();

/**
 * True when a parsed gated `command` may run as it is: it only adds to a
 * project that is ready for it, or it has `--force`, or it is inside a setup
 * session for the folder it acts on.
 */
export const isManualRunAllowed = (command: Command) => {
  const options = gated.get(command);
  const target = gateTarget(command, options);
  return (
    command.opts().force === true ||
    options?.addsToProject?.(target, command.opts()) === true ||
    isSetupSessionActive({ target })
  );
};

/**
 * Stops `command` when a coding agent types it outside a setup session for
 * the folder it acts on, and points the agent at the command to run instead.
 * A run that only adds to a project that is ready for it (`addsToProject`) is
 * not stopped, and neither are commands that run it internally (init runs
 * create, cloud setup runs create).
 */
export const addAgentGate = (
  command: Command,
  options: AgentGateOptions = {},
) => {
  if (gated.has(command)) return command;
  gated.set(command, options);
  command.addOption(
    new Option(
      "--force",
      "run even when a coding agent is detected outside a setup session",
    ).hideHelp(),
  );
  command.hook("preAction", async (thisCommand) => {
    if (typedCommand() !== command.name()) return;
    if (
      !shouldGateAgent({ setupSessionActive: () => false }) ||
      isManualRunAllowed(thisCommand)
    )
      return;
    await new Promise<void>((resolve) =>
      process.stderr.write(`${AGENT_GATE_MESSAGE}\n`, () => resolve()),
    );
    process.exit(AGENT_GATE_EXIT_CODE);
  });
  return command;
};
