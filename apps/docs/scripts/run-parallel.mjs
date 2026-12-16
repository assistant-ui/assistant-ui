import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

function scriptCommand(scriptPath) {
  const ext = path.extname(scriptPath);
  if (ext === ".ts" || ext === ".mts" || ext === ".cts") {
    return [process.execPath, [require.resolve("tsx/cli"), scriptPath]];
  }
  return [process.execPath, [scriptPath]];
}

/**
 * Runs independent Node/TSX scripts concurrently without invoking nested `pnpm`
 * processes (which race under `verifyDepsBeforeRun: install`).
 */
export async function runParallel(scripts, { cwd = process.cwd() } = {}) {
  if (scripts.length === 0) return;

  const children = scripts.map((script) => {
    const [command, args] = scriptCommand(script);
    return spawn(command, args, { cwd, env: process.env, stdio: "inherit" });
  });

  const killChildren = (signal) => {
    for (const child of children) {
      if (child.exitCode === null && !child.killed) child.kill(signal);
    }
  };
  process.once("SIGINT", killChildren);
  process.once("SIGTERM", killChildren);

  try {
    const results = await Promise.all(
      children.map(
        (child, index) =>
          new Promise((resolve) => {
            child.once("error", (error) => {
              killChildren("SIGTERM");
              resolve({
                script: scripts[index],
                error,
                code: null,
                signal: null,
              });
            });
            child.once("close", (code, signal) =>
              resolve({ script: scripts[index], error: null, code, signal }),
            );
          }),
      ),
    );

    const failure =
      results.find(({ error }) => error !== null) ??
      results.find(({ code, signal }) => code !== 0 || signal !== null);
    if (failure) {
      if (failure.error) throw failure.error;
      const reason = failure.signal
        ? `signal ${failure.signal}`
        : `exit code ${failure.code}`;
      throw new Error(`${failure.script} failed with ${reason}`);
    }
  } finally {
    process.off("SIGINT", killChildren);
    process.off("SIGTERM", killChildren);
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const scripts = process.argv.slice(2);
  if (scripts.length === 0) {
    console.error("Usage: node ./scripts/run-parallel.mjs <script>...");
    process.exitCode = 1;
  } else {
    runParallel(scripts).catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
  }
}
