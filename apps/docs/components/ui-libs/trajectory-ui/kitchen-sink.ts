/**
 * A hand-written trajectory that calls every common coding-agent tool
 * once or more: shell commands (some with Bakeoff's per-command record: each
 * command's streams, what it discarded, and the files it redirected to), file
 * reads, writes and edits, searches, the web, a todo list, a subagent, an MCP
 * tool, a skill, and a call that fails.
 */

import type {
  Action,
  TrajectoryDocument,
  ContentPart,
  Step,
} from "@/components/assistant-ui/trajectory-ui/trajectory";

const CWD = "/workspace/acme-api";
const BAKEOFF = "com.assistant-ui.bakeoff";

const at = (seconds: number) =>
  new Date(Date.UTC(2026, 11, 16, 18, 4, 0) + seconds * 1000).toISOString();

let clock = 0;
let nextAction = 0;

const text = (value: string): ContentPart => ({ type: "text", text: value });
const thought = (value: string): ContentPart => ({
  type: "reasoning",
  reasoning: { text: value, summarized: true },
});

interface Call {
  name: string;
  arguments: Record<string, unknown>;
  output?: string;
  canonical?: Action["canonical"];
  error?: string;
  extensions?: Action["extensions"];
  seconds?: number;
}

function action(call: Call): Action {
  const start = clock;
  clock += call.seconds ?? 1;
  return {
    action_id: `toolu_${String(++nextAction).padStart(2, "0")}`,
    type: "tool",
    name: call.name,
    arguments: call.arguments,
    ...(call.canonical ? { canonical: call.canonical } : {}),
    ...(call.output !== undefined
      ? { output: [{ type: "text", text: call.output }] }
      : {}),
    ...(call.error !== undefined
      ? { errored: true, error: { message: call.error } }
      : {}),
    ...(call.extensions ? { extensions: call.extensions } : {}),
    start_time: at(start),
    end_time: at(clock),
  };
}

const bash = (
  command: string,
  output: string,
  exitCode = 0,
  more: Partial<Call> = {},
): Call => ({
  name: "Bash",
  arguments: { command, ...(more.arguments ?? {}) },
  output,
  canonical: { shell_command: { command, cwd: CWD, exit_code: exitCode } },
  ...(more.extensions ? { extensions: more.extensions } : {}),
  ...(more.seconds ? { seconds: more.seconds } : {}),
});

let stepId = 0;

function agent(...parts: (ContentPart | Call)[]): Step {
  const start = clock;
  clock += 2;
  const actions: Action[] = [];
  const content = parts.map((part): ContentPart => {
    if ("name" in part && "arguments" in part) {
      const made = action(part);
      actions.push(made);
      return { type: "action", action_id: made.action_id };
    }
    return part;
  });
  return {
    step_id: ++stepId,
    source: "agent",
    start_time: at(start),
    end_time: at(clock),
    content,
    ...(actions.length ? { actions } : {}),
    metrics: {
      input_tokens: 18_000 + stepId * 1_400,
      output_tokens: 180 + actions.length * 120,
      cost_usd: 0.05,
    },
  };
}

function user(value: string): Step {
  return {
    step_id: ++stepId,
    source: "user",
    start_time: at(clock),
    content: [text(value)],
  };
}

/** Claude Code loads a skill's instructions as a message right after its call. */
function system(value: string): Step {
  return {
    step_id: ++stepId,
    source: "system",
    start_time: at(clock),
    content: [text(value)],
  };
}

const SKILL = "api-conventions";

const SKILL_BODY = `Base directory for this skill: ${CWD}/.claude/skills/${SKILL}

# acme-api conventions

Each feature lives in \`src/<feature>/\` and registers its routes from \`routes.ts\`, called once from \`src/server.ts\`.

## Adding an endpoint

1. Add the handler to the feature's \`routes.ts\`, or a new \`src/<feature>/route.ts\` for a feature of its own.
2. Test it with vitest beside the handler, calling \`app.request\` (no server).
3. Add the endpoint to the README's endpoint table.

## Responses

- Answer JSON with \`c.json\`; never leak versions, hostnames or the environment.
- A health or status endpoint answers fast and touches no database.`;

const TEST_OUTPUT = [
  "",
  " RUN  v3.2.4 /workspace/acme-api",
  "",
  " ✓ src/users/users.test.ts (9 tests) 54ms",
  " ✓ src/auth/session.test.ts (6 tests) 41ms",
  " ✓ src/billing/invoice.test.ts (12 tests) 88ms",
  "",
  " Test Files  3 passed (3)",
  "      Tests  27 passed (27)",
  "   Duration  1.02s",
].join("\n");

const LONG_OUTPUT = Array.from({ length: 64 }, (_, i) => {
  const suite = ["users", "auth", "billing", "health"][i % 4];
  return ` ✓ src/${suite}/${suite}.test.ts > case ${i + 1} ${10 + ((i * 7) % 40)}ms`;
})
  .concat(["", " Test Files  4 passed (4)", "      Tests  64 passed (64)"])
  .join("\n");

const ROUTE_TS = `import type { Hono } from "hono";

export function health(app: Hono) {
  app.get("/health", (c) =>
    c.json({
      ok: true,
      uptime: Math.round(process.uptime()),
    }),
  );
}`;

const FIXTURE_JSON = `{
  "ok": true,
  "uptime": 42,
  "checks": {
    "database": "ok"
  }
}`;

const TEST_TS = `import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { health } from "./route";

describe("GET /health", () => {
  it("answers ok with the uptime", async () => {
    const app = new Hono();
    health(app);
    const res = await app.request("/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true });
  });
});`;

const SERVER_TS = [
  '     1\timport { Hono } from "hono";',
  '     2\timport { users } from "./users/routes";',
  '     3\timport { billing } from "./billing/routes";',
  "     4\t",
  "     5\texport const app = new Hono();",
  "     6\t",
  "     7\tusers(app);",
  "     8\tbilling(app);",
  "     9\t",
  "    10\texport default app;",
].join("\n");

const steps: Step[] = [
  user(
    "Add a `/health` endpoint to the API that reports uptime, with a test, and document it in the README.",
  ),
  agent({
    name: "Skill",
    arguments: { skill: SKILL },
    output: `Launching skill: ${SKILL}`,
    canonical: {
      type: "skill_activate",
      skill_activate: { skill_name: SKILL },
    },
  }),
  system(SKILL_BODY),
  agent(
    thought(
      "The user wants a health endpoint. I should find how routes are registered, follow the same pattern, add a vitest test next to it, and update the README's endpoint table.",
    ),
    text("I'll look at how the API registers its routes first."),
    {
      name: "TodoWrite",
      arguments: {
        todos: [
          { content: "Find how routes are registered", status: "in_progress" },
          { content: "Add the /health route", status: "pending" },
          { content: "Test it", status: "pending" },
          { content: "Document it in the README", status: "pending" },
        ],
      },
      output: "Todos have been modified successfully.",
    },
    {
      name: "LS",
      arguments: { path: CWD },
      output: [
        "- /workspace/acme-api/",
        "  - README.md",
        "  - package.json",
        "  - src/",
        "  - tsconfig.json",
        "  - vitest.config.ts",
      ].join("\n"),
    },
    {
      name: "Glob",
      arguments: { pattern: "src/**/routes.ts" },
      output: [
        `${CWD}/src/users/routes.ts`,
        `${CWD}/src/billing/routes.ts`,
      ].join("\n"),
    },
    {
      name: "Grep",
      arguments: {
        pattern: "app\\.(get|post)\\(",
        path: `${CWD}/src`,
        output_mode: "content",
        "-n": true,
      },
      output: [
        'src/users/routes.ts:6:  app.get("/users", list);',
        'src/users/routes.ts:7:  app.post("/users", create);',
        'src/billing/routes.ts:5:  app.get("/invoices", invoices);',
      ].join("\n"),
    },
    {
      name: "Read",
      arguments: { file_path: `${CWD}/src/server.ts` },
      canonical: { file_read: { path: `${CWD}/src/server.ts` } },
      output: SERVER_TS,
    },
    {
      name: "Read",
      arguments: { file_path: `${CWD}/src/health.ts` },
      canonical: { file_read: { path: `${CWD}/src/health.ts` } },
      error: "File does not exist.",
    },
  ),
  agent(
    text(
      "Each feature registers its routes from `src/<feature>/routes.ts`. Let me check the suite passes before I change anything.",
    ),
    bash("pnpm install && pnpm test 2>&1 | tail -20", TEST_OUTPUT, 0, {
      seconds: 9,
      extensions: {
        [BAKEOFF]: {
          commands: [
            {
              text: "pnpm install",
              exit_code: 0,
              stdout:
                "Lockfile is up to date, resolution step is skipped\nAlready up to date\n\nDone in 412ms",
              stderr:
                " WARN  deprecated @types/hono@0.0.1: hono ships its own types",
              start_time: at(10),
              end_time: at(11),
            },
            {
              text: "pnpm test 2>&1",
              exit_code: 0,
              start_time: at(11),
              end_time: at(18),
            },
            {
              text: "tail -20",
              exit_code: 0,
              stdout: TEST_OUTPUT,
              start_time: at(11),
              end_time: at(18),
            },
          ],
        },
      },
    }),
    bash(
      'grep -rn "TODO" src | cut -d: -f1 | sort | uniq -c | sort -rn | head -5',
      "      3 src/billing/invoice.ts\n      1 src/users/routes.ts",
    ),
  ),
  agent(
    thought(
      "Routes take the app and register on it. I'll write the route and a JSON fixture for the expected body with heredocs, then wire it into server.ts.",
    ),
    bash(
      `mkdir -p src/health && cat > src/health/route.ts <<'EOF'\n${ROUTE_TS}\nEOF\ncat > src/health/fixture.json <<'EOF'\n${FIXTURE_JSON}\nEOF`,
      "",
      0,
      {
        extensions: {
          [BAKEOFF]: {
            commands: [
              { text: "mkdir -p src/health", exit_code: 0 },
              {
                text: `cat > src/health/route.ts <<'EOF'\n${ROUTE_TS}\nEOF`,
                exit_code: 0,
                redirects: [
                  {
                    path: "src/health/route.ts",
                    mode: "write",
                    fd: "stdout",
                    bytes: ROUTE_TS.length + 1,
                    before: "",
                  },
                ],
              },
              {
                text: `cat > src/health/fixture.json <<'EOF'\n${FIXTURE_JSON}\nEOF`,
                exit_code: 0,
                redirects: [
                  {
                    path: "src/health/fixture.json",
                    mode: "write",
                    fd: "stdout",
                    bytes: FIXTURE_JSON.length + 1,
                    before: `{\n  "ok": true,\n  "uptime": 42\n}\n`,
                  },
                ],
              },
            ],
          },
        },
      },
    ),
    {
      name: "Edit",
      arguments: {
        file_path: `${CWD}/src/server.ts`,
        old_string: 'import { billing } from "./billing/routes";\n',
        new_string:
          'import { billing } from "./billing/routes";\nimport { health } from "./health/route";\n',
      },
      canonical: {
        file_write: {
          path: `${CWD}/src/server.ts`,
          operation: "edit",
          lines_added: 1,
          lines_deleted: 0,
        },
      },
      output: "The file /workspace/acme-api/src/server.ts has been updated.",
    },
    {
      name: "Edit",
      arguments: {
        file_path: `${CWD}/src/server.ts`,
        old_string: "users(app);\nbilling(app);",
        new_string: "users(app);\nbilling(app);\nhealth(app);",
      },
      output: "The file /workspace/acme-api/src/server.ts has been updated.",
    },
    {
      name: "Write",
      arguments: {
        file_path: `${CWD}/src/health/route.test.ts`,
        content: TEST_TS,
      },
      canonical: {
        file_write: {
          path: `${CWD}/src/health/route.test.ts`,
          operation: "create",
        },
      },
      output:
        "File created successfully at: /workspace/acme-api/src/health/route.test.ts",
    },
    bash(
      `sed -i '' -e 's/uptime:/uptimeSeconds:/' -e 's|"uptime"|"uptimeSeconds"|g' src/health/route.ts src/health/fixture.json && grep -n uptime src/health/fixture.json`,
      '3:  "uptimeSeconds": 42,',
    ),
  ),
  agent(
    bash(
      "cd /workspace/acme-api && pnpm build && pnpm vitest run src/health && echo ok",
      [
        "> acme-api@1.4.0 build",
        "> tsc -p .",
        "",
        " FAIL  src/health/route.test.ts > GET /health > answers ok with the uptime",
        "TypeError: app.request is not a function",
        " ❯ src/health/route.test.ts:9:27",
        "",
        " Test Files  1 failed (1)",
        "      Tests  1 failed (1)",
      ].join("\n"),
      1,
      {
        seconds: 6,
        extensions: {
          [BAKEOFF]: {
            commands: [
              {
                text: "cd /workspace/acme-api",
                exit_code: 0,
                start_time: at(40),
                end_time: at(40),
              },
              {
                text: "pnpm build",
                exit_code: 0,
                stdout: "> acme-api@1.4.0 build\n> tsc -p .\n",
                start_time: at(40),
                end_time: at(43),
              },
              {
                text: "pnpm vitest run src/health",
                exit_code: 1,
                stdout: [
                  "",
                  " RUN  v3.2.4 /workspace/acme-api",
                  "",
                  " Test Files  1 failed (1)",
                  "      Tests  1 failed (1)",
                ].join("\n"),
                stderr: [
                  " FAIL  src/health/route.test.ts > GET /health > answers ok with the uptime",
                  "TypeError: app.request is not a function",
                  " ❯ src/health/route.test.ts:9:27",
                ].join("\n"),
                start_time: at(43),
                end_time: at(46),
              },
            ],
          },
        },
      },
    ),
    thought(
      "app.request missing means the installed Hono is older than v4. I should check the docs for the testing helper in this version rather than guess.",
    ),
    {
      name: "WebSearch",
      arguments: { query: "hono testing app.request version" },
      output: [
        "1. Testing - Hono: https://hono.dev/docs/guides/testing",
        "2. Hono v4 release notes: https://github.com/honojs/hono/releases/tag/v4.0.0",
      ].join("\n"),
    },
    {
      name: "WebFetch",
      arguments: {
        url: "https://hono.dev/docs/guides/testing",
        prompt: "How do you send a request to an app in a test?",
      },
      canonical: { web_fetch: { url: "https://hono.dev/docs/guides/testing" } },
      output:
        "Use `app.request(path)` (Hono v3.2+) to send a request to the app and get a `Response` back.",
    },
    bash(
      "ls -la node_modules/.pnpm/hono@3.1.8/node_modules/hono/dist/cjs/helper/testing/index.js node_modules/.pnpm/@hono+node-server@1.4.1_hono@3.1.8/node_modules/@hono/node-server/dist/index.js",
      [
        "-rw-r--r--  1 dev  staff  1162 Nov  2 10:14 node_modules/.pnpm/@hono+node-server@1.4.1_hono@3.1.8/node_modules/@hono/node-server/dist/index.js",
        "ls: node_modules/.pnpm/hono@3.1.8/node_modules/hono/dist/cjs/helper/testing/index.js: No such file or directory",
      ].join("\n"),
      1,
      {
        extensions: {
          [BAKEOFF]: {
            commands: [
              {
                text: "ls -la node_modules/.pnpm/hono@3.1.8/node_modules/hono/dist/cjs/helper/testing/index.js node_modules/.pnpm/@hono+node-server@1.4.1_hono@3.1.8/node_modules/@hono/node-server/dist/index.js",
                exit_code: 1,
                stdout:
                  "-rw-r--r--  1 dev  staff  1162 Nov  2 10:14 node_modules/.pnpm/@hono+node-server@1.4.1_hono@3.1.8/node_modules/@hono/node-server/dist/index.js",
                stderr:
                  "ls: node_modules/.pnpm/hono@3.1.8/node_modules/hono/dist/cjs/helper/testing/index.js: No such file or directory",
                start_time: at(52),
                end_time: at(52),
              },
            ],
          },
        },
      },
    ),
    bash(
      "pnpm why hono 2>/dev/null | head -3",
      "acme-api@1.4.0 /workspace/acme-api\n\ndependencies:",
      0,
      {
        extensions: {
          [BAKEOFF]: {
            commands: [
              {
                text: "pnpm why hono 2>/dev/null",
                exit_code: 0,
                stdout:
                  "acme-api@1.4.0 /workspace/acme-api\n\ndependencies:\nhono 3.1.8",
                discarded: {
                  stderr:
                    " WARN  Issues with peer dependencies found\n└─┬ @hono/node-server 1.4.1\n  └── ✕ unmet peer hono@^4.0.0: found 3.1.8",
                },
                start_time: at(53),
                end_time: at(54),
              },
              {
                text: "head -3",
                exit_code: 0,
                stdout: "acme-api@1.4.0 /workspace/acme-api\n\ndependencies:",
                start_time: at(53),
                end_time: at(54),
              },
            ],
          },
        },
      },
    ),
    bash(
      "pnpm add hono@^4 && pnpm vitest run --reporter verbose",
      LONG_OUTPUT,
      0,
      { seconds: 8 },
    ),
    bash(
      "echo coverage/ >> .gitignore && pnpm vitest run --coverage > coverage.txt 2> vitest-errors.txt && curl -s http://localhost:3000/favicon.ico > /dev/null",
      "",
      0,
      {
        seconds: 5,
        extensions: {
          [BAKEOFF]: {
            commands: [
              {
                text: "echo coverage/ >> .gitignore",
                exit_code: 0,
                redirects: [
                  {
                    path: ".gitignore",
                    mode: "append",
                    fd: "stdout",
                    bytes: 10,
                  },
                ],
              },
              {
                text: "pnpm vitest run --coverage > coverage.txt 2> vitest-errors.txt",
                exit_code: 0,
                redirects: [
                  {
                    path: "coverage.txt",
                    mode: "write",
                    fd: "stdout",
                    bytes: 1843,
                  },
                  {
                    path: "vitest-errors.txt",
                    mode: "write",
                    fd: "stderr",
                    bytes: 0,
                  },
                ],
              },
              {
                text: "curl -s http://localhost:3000/favicon.ico > /dev/null",
                exit_code: 0,
                discarded: { truncated: true },
              },
            ],
          },
        },
      },
    ),
  ),
  agent(
    text("The test passes on Hono 4. Now the README."),
    {
      name: "MultiEdit",
      arguments: {
        file_path: `${CWD}/README.md`,
        edits: [
          {
            old_string: "| `GET /invoices` | List invoices |",
            new_string:
              "| `GET /invoices` | List invoices |\n| `GET /health` | Uptime and status, for load balancers |",
          },
          {
            old_string: "Requires Hono 3.",
            new_string: "Requires Hono 4.",
          },
        ],
      },
      output: "Applied 2 edits to /workspace/acme-api/README.md",
    },
    {
      name: "Task",
      arguments: {
        description: "Review the endpoint for leaks",
        subagent_type: "code-reviewer",
        prompt:
          "Review src/health/route.ts. Does the health endpoint reveal anything an attacker could use?",
      },
      canonical: {
        subagent: {
          trajectory_id: "kitchen-sink-review",
          agent_name: "code-reviewer",
        },
      },
      output:
        "Nothing sensitive: the body holds `ok` and a rounded uptime, no versions, hostnames or environment.",
      seconds: 12,
    },
    {
      name: "mcp__linear__create_issue",
      arguments: {
        team: "API",
        title: "Point the load balancer at /health",
        description: "The API now answers `GET /health` with `{ ok, uptime }`.",
      },
      canonical: {
        mcp: { server_name: "linear", tool_name: "create_issue" },
      },
      output: JSON.stringify(
        { id: "API-142", url: "https://linear.app/acme/issue/API-142" },
        null,
        2,
      ),
    },
    {
      name: "TodoWrite",
      arguments: {
        todos: [
          { content: "Find how routes are registered", status: "completed" },
          { content: "Add the /health route", status: "completed" },
          { content: "Test it", status: "completed" },
          { content: "Document it in the README", status: "completed" },
        ],
      },
      output: "Todos have been modified successfully.",
    },
  ),
  agent(
    text(
      [
        "Added `GET /health`. It answers with the process uptime:",
        "",
        "```ts",
        'app.get("/health", (c) =>',
        "  c.json({ ok: true, uptime: Math.round(process.uptime()) }),",
        ");",
        "```",
        "",
        "What changed:",
        "",
        "- `src/health/route.ts` registers the route, and `server.ts` wires it in.",
        "- `src/health/route.test.ts` covers it; the suite is green (64 tests).",
        "- Hono goes from 3.1 to 4, which `app.request` needs.",
        "",
        "| File | Change |",
        "| --- | --- |",
        "| `src/health/route.ts` | new |",
        "| `src/server.ts` | +2 |",
        "| `README.md` | endpoint table, Hono version |",
        "",
        "I also opened **API-142** to point the load balancer at it.",
      ].join("\n"),
    ),
  ),
  agent(
    text(
      "Starting the login in the background, then waiting for it to finish.",
    ),
    bash(
      "( cd /Users/simon/code/nomos && pnpm ship --app > /private/tmp/claude-501/-Users-simon-code-acme-api/11a77779-d707-493d-8d64-6a36c5449997/scratchpad/aui-login.log 2>&1 & ) ;",
      "",
    ),
    bash(
      'f=/private/tmp/claude-501/-Users-simon-code-acme-api/11a77779-d707-493d-8d64-6a36c5449997/scratchpad/aui-login.log; for i in $(seq 1 360); do grep -qiE "logged in|error" $f && break; sleep 5; done; tail -3 $f;',
      "Logged in as simon\nSession saved\nDone",
    ),
    bash("cd /Users/simon/.nomos/coordinator; rm -f RELAUNCH-NEXT.md;", ""),
    bash(
      'gh api repos/acme/acme-api/contents/.github/workflows/npm-publish.yml --jq .content | base64 -d | grep -nE "environment|id-token" | head',
      "12:    environment: npm\n15:      id-token: write",
    ),
    bash(
      `board tasks --all --board AUI --json 2>/dev/null | python3 -c "import json,sys;d=json.load(sys.stdin)
for b in d['boards']: print(b['key'], len(b['tasks']))" | tail -8`,
      "AUI 42\nLIFE 17",
    ),
    bash(
      "cat > /Users/simon/.nomos/coordinator/RELAUNCH-NEXT.md <<'EOF'\n# Relaunch next\n\nAfter the restart, pick up the login check where it stopped: the session file is in the scratchpad, and the board card has the steps that are left.\nEOF\ncd /Users/simon/code/nomos && git status --short | head -5",
      " M apps/web/src/login.ts",
    ),
  ),
];

const rootEnd = clock;

clock = 70;
stepId = 0;
const reviewSteps: Step[] = [
  user(
    "Review src/health/route.ts. Does the health endpoint reveal anything an attacker could use?",
  ),
  agent(
    {
      name: "Read",
      arguments: { file_path: `${CWD}/src/health/route.ts` },
      canonical: { file_read: { path: `${CWD}/src/health/route.ts` } },
      output: ROUTE_TS,
    },
    {
      name: "Grep",
      arguments: { pattern: "process\\.env", path: `${CWD}/src/health` },
      output: "No matches found",
    },
  ),
  agent(
    text(
      "Nothing sensitive: the body holds `ok` and a rounded uptime, no versions, hostnames or environment.",
    ),
  ),
];

export const KITCHEN_SINK: TrajectoryDocument = {
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
  sessions: [
    {
      type: "session",
      session_id: "kitchen-sink",
      session: {
        title: "Add a /health endpoint",
        final_metrics: {
          total_duration_ms: (rootEnd + 4) * 1000,
          total_steps: steps.length + reviewSteps.length,
          total_input_tokens: 412_800,
          total_output_tokens: 6_940,
          total_cost_usd: 1.37,
        },
      },
    },
  ],
  trajectories: [
    {
      type: "trajectory",
      session_id: "kitchen-sink",
      trajectory_id: "kitchen-sink-root",
      trajectory: {
        status: "completed",
        start_time: at(0),
        end_time: at(rootEnd),
        agent: {
          name: "claude-code",
          version: "2.3.0",
          model: {
            name: "claude-opus-5-5",
            provider: "anthropic",
            reasoning_effort: "medium",
          },
          skills: [
            {
              name: SKILL,
              description:
                "How acme-api lays out routes, tests and docs. Use when adding or changing an endpoint.",
            },
          ],
        },
        environments: [{ cwd: CWD }],
      },
      steps,
    },
    {
      type: "trajectory",
      session_id: "kitchen-sink",
      trajectory_id: "kitchen-sink-review",
      trajectory: {
        parent_trajectory_id: "kitchen-sink-root",
        parent_reason: "subagent",
        status: "completed",
        agent: {
          name: "code-reviewer",
          model: { name: "claude-haiku-5" },
        },
        environments: [{ cwd: CWD }],
      },
      steps: reviewSteps,
    },
  ],
};
