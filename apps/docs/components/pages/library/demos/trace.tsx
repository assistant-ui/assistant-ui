"use client";

import {
  parseAtif,
  type AtifTrajectoriesDocument,
} from "@/components/assistant-ui/atif-ui/atif";
import { Trace } from "@/components/assistant-ui/elements/trace";
import { ATIF_FAILED, ATIF_SAMPLE } from "@/components/ui-libs/atif-ui/sample";

const SAMPLE = parseAtif(ATIF_SAMPLE);

const scroll = "h-full w-full max-w-2xl overflow-y-auto";

export function TraceDemo() {
  return (
    <div className={scroll}>
      <Trace document={SAMPLE} />
    </div>
  );
}

export function TraceFailedDemo() {
  return (
    <div className={scroll}>
      <Trace document={ATIF_FAILED} />
    </div>
  );
}

const at = (seconds: number) =>
  new Date(Date.UTC(2026, 11, 7, 10, 0, seconds)).toISOString();

const SEED_ERROR: AtifTrajectoriesDocument = {
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "run-7",
      trajectory: {
        status: "failed",
        agent: { name: "claude-code", model: { name: "claude-opus-4-5" } },
        environments: [{ cwd: "/workspace/acme-web" }],
      },
      steps: [
        {
          step_id: 1,
          source: "user",
          start_time: at(0),
          content: [{ type: "text", text: "Seed the dev database." }],
        },
        {
          step_id: 2,
          source: "agent",
          start_time: at(1),
          end_time: at(9),
          content: [{ type: "text", text: "I'll run the seed script." }],
          actions: [
            {
              action_id: "seed",
              name: "Bash",
              start_time: at(2),
              end_time: at(6),
              errored: true,
              canonical: {
                shell_command: { command: "pnpm db:seed", exit_code: 1 },
              },
              output: [
                {
                  type: "text",
                  text: "> acme-web@0.1.0 db:seed\n> tsx prisma/seed.ts\n\nSeeding users…",
                },
              ],
              error: {
                message: [
                  "TypeError: Cannot read properties of undefined (reading 'id')",
                  "    at seedUsers (prisma/seed.ts:27:22)",
                  "    at main (prisma/seed.ts:40:3)",
                  "    at Module._compile (node:internal/modules/cjs/loader:1554:14)",
                  "    at Object.transformer (node_modules/tsx/dist/register.cjs:2:1204)",
                  "    at Module.load (node:internal/modules/cjs/loader:1288:32)",
                ].join("\n"),
              },
            },
            {
              action_id: "read",
              name: "Read",
              start_time: at(7),
              end_time: at(7),
              canonical: {
                file_read: { path: "/workspace/acme-web/prisma/seed.ts" },
              },
            },
            {
              action_id: "lookup",
              name: "get_schema",
              arguments: { model: "User" },
              start_time: at(8),
              end_time: at(9),
              output: [{ type: "text", text: "User { id, email, org? }" }],
            },
          ],
        },
      ],
    },
  ],
};

export function TraceErrorDemo() {
  return (
    <div className={scroll}>
      <Trace document={SEED_ERROR} />
    </div>
  );
}
