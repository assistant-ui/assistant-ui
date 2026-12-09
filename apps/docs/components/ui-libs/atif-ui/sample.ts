/**
 * A hand-written ATIF v2.0 `"trajectories"` document: a coding agent finds
 * why a login test fails, sends a subagent to look for the code, and fixes
 * it. One retry branch is left in to show lineage.
 */

import type { AtifTrajectoriesDocument } from "@/components/assistant-ui/atif-ui/atif";

const at = (seconds: number) =>
  new Date(Date.UTC(2026, 11, 6, 9, 30, seconds)).toISOString();

const TEST_OUTPUT = [
  " RUN  v3.2.4 /workspace/acme-web/apps/web",
  "",
  " ✓ src/auth/password.test.ts (6 tests) 41ms",
  " ✓ src/auth/token.test.ts (4 tests) 18ms",
  " ❯ src/auth/session.test.ts (4 tests | 1 failed) 63ms",
  "   ✓ creates a session for a valid user",
  "   ✓ refreshes a session before it expires",
  "   × sets an HttpOnly session cookie",
  "   ✓ clears the cookie on sign out",
  "",
  "⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯",
  "",
  " FAIL  src/auth/session.test.ts > sets an HttpOnly session cookie",
  "AssertionError: expected 'session=4f1c9a; Path=/; SameSite=Lax' to contain 'HttpOnly'",
  "",
  " ❯ src/auth/session.test.ts:38:27",
  "     36|     const res = await signIn(user);",
  "     37|     const cookie = res.headers.get('set-cookie');",
  "     38|     expect(cookie).toContain('HttpOnly');",
  "       |                    ^",
  "     39|   });",
  "",
  " Test Files  1 failed | 2 passed (3)",
  "      Tests  1 failed | 13 passed (14)",
  "   Duration  1.21s",
].join("\n");

const SESSION_DIFF = [
  "--- a/apps/web/src/auth/session.ts",
  "+++ b/apps/web/src/auth/session.ts",
  "@@ -40,6 +40,7 @@ export function serializeSession(session: Session) {",
  "   return serializeCookie(SESSION_COOKIE, session.id, {",
  '     path: "/",',
  '     sameSite: "lax",',
  "+    httpOnly: true,",
  '     secure: process.env.NODE_ENV === "production",',
  "   });",
  " }",
].join("\n");

const agent = {
  name: "claude-code",
  version: "2.1.4",
  model: { name: "claude-opus-4-5", provider: "anthropic" },
};

const rows: unknown[] = [
  {
    type: "meta",
    meta: {
      schema_version: "ATIF-v2.0",
      document_type: "trajectories",
      create_time: at(80),
    },
  },
  {
    type: "session",
    session_id: "sess-7d2e",
    session: { title: "Fix the failing login test" },
  },
  {
    type: "trajectory",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e",
    trajectory: {
      status: "completed",
      start_time: at(0),
      end_time: at(78),
      agent,
      environments: [
        {
          os: "linux",
          cwd: "/workspace/acme-web",
          vcs: { system: "git", branch: "fix/session-cookie" },
        },
      ],
      extensions: { "com.example.importer": { source: "claude-code" } },
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e",
    step: {
      step_id: 1,
      source: "user",
      start_time: at(0),
      end_time: at(0),
      content: [
        {
          type: "text",
          text: "The login test started failing after the cookie change. Can you find out why and fix it?",
        },
      ],
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e",
    step: {
      step_id: 2,
      source: "agent",
      start_time: at(1),
      end_time: at(17),
      content: [
        {
          type: "reasoning",
          reasoning: {
            text: "The failure is in the auth tests. Running them first shows which assertion breaks before I read any code.",
            signature:
              "EqQBCkYIBxgCKkDp3m2v8Q1kZr7sN0cW4yJbH5tLxA9fUe6gVnMiOaRzPqTdKw2CsYjB1hXlFoG7uEtI3vD8Sx0QmZpN4kLr",
          },
        },
        { type: "text", text: "I'll run the auth tests to see the failure." },
        { type: "action", action_id: "toolu_bash_1" },
      ],
      actions: [
        {
          action_id: "toolu_bash_1",
          type: "tool",
          name: "Bash",
          arguments: {
            command:
              'cd apps/web && pnpm install --frozen-lockfile --prefer-offline && pnpm vitest run src/auth --reporter=default 2>&1 | tail -40; echo "exit: ${PIPESTATUS[0]}"',
            description: "Run the auth tests",
          },
          start_time: at(5),
          end_time: at(17),
          output: [{ type: "text", text: TEST_OUTPUT }],
          canonical: {
            type: "shell_command",
            shell_command: {
              cwd: "/workspace/acme-web",
              command:
                'cd apps/web && pnpm install --frozen-lockfile --prefer-offline && pnpm vitest run src/auth --reporter=default 2>&1 | tail -40; echo "exit: ${PIPESTATUS[0]}"',
              exit_code: 1,
            },
          },
        },
      ],
      stop_reason: "tools",
      metrics: {
        input_tokens: 18_420,
        output_tokens: 186,
        cache_read_tokens: 16_210,
        cost_usd: 0.0412,
        duration_ms: 3_900,
      },
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e",
    step: {
      step_id: 3,
      source: "agent",
      start_time: at(18),
      end_time: at(52),
      content: [
        {
          type: "text",
          text: "The session cookie lost its HttpOnly flag. I'll have a subagent find where the cookie is built.",
        },
        { type: "action", action_id: "toolu_task_1" },
      ],
      actions: [
        {
          action_id: "toolu_task_1",
          type: "tool",
          name: "Task",
          arguments: {
            description: "Find the session cookie",
            prompt:
              "Find where the session cookie is serialized in apps/web and report the file and line.",
            subagent_type: "Explore",
          },
          start_time: at(21),
          end_time: at(51),
          output: [
            {
              type: "text",
              text: "serializeSession() in apps/web/src/auth/session.ts:40 builds the cookie. It passes path, sameSite and secure, but no httpOnly.",
            },
          ],
          canonical: {
            type: "subagent",
            subagent: {
              trajectory_id: "sess-7d2e/explore-1",
              agent_name: "Explore",
              prompt:
                "Find where the session cookie is serialized in apps/web and report the file and line.",
            },
          },
        },
      ],
      stop_reason: "tools",
      metrics: {
        input_tokens: 19_870,
        output_tokens: 142,
        cache_read_tokens: 18_400,
        cost_usd: 0.0198,
        duration_ms: 2_700,
      },
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e",
    step: {
      step_id: 4,
      source: "agent",
      start_time: at(53),
      end_time: at(62),
      content: [
        {
          type: "reasoning",
          reasoning: {
            signature:
              "ErUBCkYIBxgCKkB7nQ2xW9cLm4Vt1RzJ8sKdY0pGhA6eUi3bNoFq5TjM2wXlS7vC9rE4yPgD1kHuZ0aIfO8nB6tQmLx3Wc",
          },
        },
        { type: "action", action_id: "toolu_read_1" },
        { type: "action", action_id: "toolu_edit_1" },
      ],
      actions: [
        {
          action_id: "toolu_read_1",
          type: "tool",
          name: "Read",
          arguments: {
            file_path: "/workspace/acme-web/apps/web/src/auth/session.ts",
            offset: 36,
            limit: 12,
          },
          start_time: at(56),
          end_time: at(56),
          output: [
            {
              type: "text",
              text: [
                "36  export function serializeSession(session: Session) {",
                "37    return serializeCookie(SESSION_COOKIE, session.id, {",
                '38      path: "/",',
                '39      sameSite: "lax",',
                '40      secure: process.env.NODE_ENV === "production",',
                "41    });",
                "42  }",
              ].join("\n"),
            },
          ],
          canonical: {
            type: "file_read",
            file_read: {
              path: "apps/web/src/auth/session.ts",
              line_start: 36,
              line_end: 47,
            },
          },
        },
        {
          action_id: "toolu_edit_1",
          type: "tool",
          name: "Edit",
          arguments: {
            file_path: "/workspace/acme-web/apps/web/src/auth/session.ts",
            old_string: '    sameSite: "lax",\n',
            new_string: '    sameSite: "lax",\n    httpOnly: true,\n',
          },
          start_time: at(60),
          end_time: at(61),
          output: [
            {
              type: "text",
              text: "The file apps/web/src/auth/session.ts has been updated.",
            },
          ],
          canonical: {
            type: "file_write",
            file_write: {
              path: "apps/web/src/auth/session.ts",
              operation: "edit",
              diff: SESSION_DIFF,
              lines_added: 1,
              lines_deleted: 0,
            },
          },
        },
      ],
      stop_reason: "tools",
      metrics: {
        input_tokens: 21_350,
        output_tokens: 311,
        cache_read_tokens: 19_800,
        reasoning_tokens: 120,
        cost_usd: 0.0286,
        duration_ms: 3_100,
      },
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e",
    step: {
      step_id: 5,
      source: "agent",
      start_time: at(63),
      end_time: at(73),
      content: [{ type: "action", action_id: "toolu_bash_2" }],
      actions: [
        {
          action_id: "toolu_bash_2",
          type: "tool",
          name: "Bash",
          arguments: { command: "cd apps/web && pnpm vitest run src/auth" },
          start_time: at(65),
          end_time: at(73),
          output: [
            {
              type: "text",
              text: " Test Files  3 passed (3)\n      Tests  14 passed (14)\n   Duration  1.18s",
            },
          ],
          canonical: {
            type: "shell_command",
            shell_command: {
              cwd: "/workspace/acme-web",
              command: "cd apps/web && pnpm vitest run src/auth",
              exit_code: 0,
            },
          },
        },
      ],
      stop_reason: "tools",
      metrics: {
        input_tokens: 21_980,
        output_tokens: 64,
        cache_read_tokens: 21_300,
        cost_usd: 0.0121,
        duration_ms: 1_600,
      },
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e",
    step: {
      step_id: 6,
      source: "agent",
      start_time: at(74),
      end_time: at(78),
      content: [
        {
          type: "text",
          text: "Fixed. serializeSession() stopped passing httpOnly when it moved to the shared cookie helper, so the session cookie was readable from scripts. I restored the flag, and all 14 auth tests pass.",
        },
      ],
      stop_reason: "completed",
      metrics: {
        input_tokens: 22_140,
        output_tokens: 58,
        cache_read_tokens: 21_900,
        cost_usd: 0.0109,
        duration_ms: 3_800,
      },
    },
  },
  {
    type: "trajectory",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e/explore-1",
    trajectory: {
      parent_trajectory_id: "sess-7d2e",
      parent_reason: "subagent",
      parent_action_id: "toolu_task_1",
      title: "Explore",
      status: "completed",
      start_time: at(21),
      end_time: at(51),
      agent: {
        name: "claude-code",
        role: "Explore",
        model: { name: "claude-haiku-4-5", provider: "anthropic" },
      },
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e/explore-1",
    step: {
      step_id: 1,
      source: "user",
      start_time: at(21),
      end_time: at(21),
      content: [
        {
          type: "text",
          text: "Find where the session cookie is serialized in apps/web and report the file and line.",
        },
      ],
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e/explore-1",
    step: {
      step_id: 2,
      source: "agent",
      start_time: at(22),
      end_time: at(31),
      content: [{ type: "action", action_id: "toolu_grep_1" }],
      actions: [
        {
          action_id: "toolu_grep_1",
          type: "tool",
          name: "Grep",
          arguments: {
            pattern: "serializeCookie\\(SESSION",
            path: "apps/web/src",
          },
          start_time: at(24),
          end_time: at(31),
          output: [
            {
              type: "text",
              text: "apps/web/src/auth/session.ts:37:  return serializeCookie(SESSION_COOKIE, session.id, {",
            },
          ],
          canonical: {
            type: "file_search",
            file_search: {
              query: "serializeCookie\\(SESSION",
              directory: "apps/web/src",
            },
          },
        },
      ],
      stop_reason: "tools",
      metrics: {
        input_tokens: 6_210,
        output_tokens: 48,
        cost_usd: 0.0019,
        duration_ms: 1_400,
      },
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e/explore-1",
    step: {
      step_id: 3,
      source: "agent",
      start_time: at(32),
      end_time: at(51),
      content: [
        {
          type: "text",
          text: "serializeSession() in apps/web/src/auth/session.ts:40 builds the cookie. It passes path, sameSite and secure, but no httpOnly.",
        },
      ],
      stop_reason: "completed",
      metrics: {
        input_tokens: 6_540,
        output_tokens: 61,
        cost_usd: 0.0021,
        duration_ms: 2_200,
      },
    },
  },
  {
    type: "trajectory",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e#retry-1",
    trajectory: {
      parent_trajectory_id: "sess-7d2e",
      parent_reason: "retry",
      parent_step_id: 5,
      parent_steps_excluded: true,
      status: "cancelled",
      first_step_id: 6,
      start_time: at(74),
      end_time: at(75),
      agent,
    },
  },
  {
    type: "step",
    session_id: "sess-7d2e",
    trajectory_id: "sess-7d2e#retry-1",
    step: {
      step_id: 6,
      source: "agent",
      start_time: at(74),
      end_time: at(75),
      content: [
        { type: "text", text: "Fixed. I also renamed SESSION_COOKIE to" },
      ],
      stop_reason: "cancelled",
      metrics: { input_tokens: 22_140, output_tokens: 12, cost_usd: 0.0031 },
    },
  },
];

/** The sample as the `.atif.jsonl` text a reader would load. */
export const ATIF_SAMPLE = rows.map((row) => JSON.stringify(row)).join("\n");

const later = (seconds: number) =>
  new Date(Date.UTC(2026, 11, 6, 14, 2, seconds)).toISOString();

/** A run whose command fails and whose next model call errors. */
export const ATIF_FAILED: AtifTrajectoriesDocument = {
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "run-41",
      trajectory: {
        status: "failed",
        error: { code: "rate_limit", message: "429 Too Many Requests" },
        agent: { name: "codex-cli", model: { name: "gpt-5.2-codex" } },
      },
      steps: [
        {
          step_id: 1,
          source: "user",
          start_time: later(0),
          content: [{ type: "text", text: "Deploy the preview build." }],
        },
        {
          step_id: 2,
          source: "agent",
          start_time: later(1),
          end_time: later(9),
          content: [{ type: "action", action_id: "call_1" }],
          actions: [
            {
              action_id: "call_1",
              name: "exec_command",
              arguments: { cmd: "vercel deploy --prebuilt" },
              start_time: later(2),
              end_time: later(9),
              errored: true,
              output: [
                {
                  type: "text",
                  text: "Error: No existing credentials found. Run `vercel login`.",
                },
              ],
              canonical: {
                shell_command: {
                  command: "vercel deploy --prebuilt",
                  exit_code: 1,
                },
              },
            },
          ],
          stop_reason: "tools",
          metrics: { input_tokens: 9_820, output_tokens: 74 },
        },
        {
          step_id: 3,
          source: "agent",
          start_time: later(10),
          end_time: later(12),
          error: { code: "rate_limit", message: "429 Too Many Requests" },
          stop_reason: "errored",
        },
      ],
    },
  ],
};

/** A run that has started but recorded no step yet. */
export const ATIF_STARTED: AtifTrajectoriesDocument = {
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "run-42",
      trajectory: {
        status: "running",
        agent: { name: "claude-code", model: { name: "claude-opus-4-5" } },
      },
      steps: [],
    },
  ],
};

/**
 * A run recorded with start times only, as some agents log their steps:
 * every span closes where the next event starts.
 */
export const ATIF_START_TIMES_ONLY: AtifTrajectoriesDocument = {
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "conv-9b",
      trajectory: {
        status: "completed",
        agent: { name: "antigravity", model: { name: "gemini-3-pro" } },
      },
      steps: [
        {
          step_id: 1,
          source: "user",
          start_time: later(0),
          content: [
            {
              type: "text",
              text: "Add a dark mode toggle to the settings page.",
            },
          ],
        },
        {
          step_id: 2,
          source: "agent",
          start_time: later(2),
          actions: [
            {
              action_id: "c1",
              name: "view_file",
              start_time: later(6),
              arguments: { path: "src/settings/page.tsx" },
            },
            {
              action_id: "c2",
              name: "replace_file_content",
              start_time: later(9),
              arguments: { path: "src/settings/page.tsx" },
            },
          ],
          metrics: { input_tokens: 12_400, output_tokens: 610 },
        },
        {
          step_id: 3,
          source: "agent",
          start_time: later(21),
          actions: [
            {
              action_id: "c3",
              name: "run_command",
              start_time: later(23),
              arguments: { command: "npm run lint" },
            },
          ],
        },
        {
          step_id: 4,
          source: "agent",
          start_time: later(31),
          end_time: later(34),
          content: [
            { type: "text", text: "The toggle is in place and lint passes." },
          ],
        },
      ],
    },
  ],
};
