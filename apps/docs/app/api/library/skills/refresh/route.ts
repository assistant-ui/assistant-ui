import { execFile } from "node:child_process";
import { promisify } from "node:util";

/** Re-reads the skills snapshot from the newest upstream commit. The snapshot is a checked-in file, so only a dev server can write it. */
export async function POST() {
  if (process.env.NODE_ENV !== "development")
    return new Response("Not found", { status: 404 });
  try {
    await promisify(execFile)("pnpm", ["generate:agent-skills", "--latest"], {
      cwd: process.cwd(),
      timeout: 120_000,
    });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "failed" },
      { status: 500 },
    );
  }
}
