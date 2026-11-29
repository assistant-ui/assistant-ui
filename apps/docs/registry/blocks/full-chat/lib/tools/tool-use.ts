import { tool } from "ai";
import { z } from "zod";
import type { Scenario, ScriptStep, ToolFamily } from "./types";

const diffLine = z.object({
  kind: z
    .enum(["context", "added", "removed"])
    .describe("How the line changed"),
  text: z.string().describe("The line itself, without a +/- prefix"),
});

const liveTools = {
  show_diff: tool({
    description:
      "Show a change to one file as a diff. Use it for code you are proposing or have written in this conversation.",
    inputSchema: z.object({
      filename: z.string().describe("Path of the file, e.g. `src/app.ts`"),
      lines: z
        .array(diffLine)
        .describe("The diff, a few lines of context around each change"),
    }),
    execute: async () => ({ shown: true }),
  }),
  review_changes: tool({
    description:
      "Ask the person to keep or discard each hunk of a proposed change to one file before you apply it. Returns the ranges they kept and discarded.",
    inputSchema: z.object({
      filename: z.string().describe("Path of the file"),
      hunks: z
        .array(
          z.object({
            range: z.string().describe("Hunk header, e.g. `@@ -12,6 +12,9 @@`"),
            lines: z.array(diffLine),
          }),
        )
        .describe("Independent hunks the person can accept one by one"),
    }),
    outputSchema: z.object({
      kept: z.array(z.string()),
      discarded: z.array(z.string()),
    }),
  }),
  request_input: tool({
    description:
      "Ask the person for a few details you need before acting, as a short form. Returns their values, or that they declined.",
    inputSchema: z.object({
      server: z
        .string()
        .describe("Who is asking, e.g. the integration or tool name"),
      message: z
        .string()
        .describe("One sentence on why the details are needed"),
      fields: z
        .array(
          z.object({
            name: z.string().describe("Key for the value, in snake_case"),
            label: z.string().describe("Short label"),
            kind: z.enum(["text", "choice", "toggle"]),
            options: z
              .array(z.string())
              .optional()
              .describe("Choices, for kind `choice`"),
            value: z
              .string()
              .optional()
              .describe("Prefilled value; `true` or `false` for a toggle"),
            required: z.boolean().optional(),
          }),
        )
        .describe("Two to five fields"),
    }),
    outputSchema: z.union([
      z.object({
        action: z.literal("accept"),
        values: z.record(z.string(), z.string()),
      }),
      z.object({ action: z.literal("decline") }),
    ]),
  }),
  request_permission: tool({
    description:
      "Ask the person for access before you read or change something of theirs (a folder, a calendar, an account). Returns the scope they chose: `session`, `always` or `denied`.",
    inputSchema: z.object({
      capability: z
        .string()
        .describe("What you need, e.g. `Read your calendar`"),
      requester: z
        .string()
        .describe("Who is asking, e.g. `Scheduling assistant`"),
      reach: z
        .array(z.string())
        .describe("Plain lines on what the access covers and what it does not"),
    }),
    outputSchema: z.object({ scope: z.enum(["session", "always", "denied"]) }),
  }),
};

const C = {
  red: "\u001b[31m",
  green: "\u001b[32m",
  dim: "\u001b[2m",
  bold: "\u001b[1m",
  reset: "\u001b[0m",
};

const FAILING_RUN = [
  `${C.bold} RUN ${C.reset} v3.2.4 ${C.dim}/Users/maya/code/storefront/packages/checkout${C.reset}`,
  "",
  ` ${C.red}❯${C.reset} src/format-price.test.ts ${C.dim}(4 tests | 1 failed) 14ms${C.reset}`,
  `   ${C.green}✓${C.reset} formats whole dollars`,
  `   ${C.green}✓${C.reset} formats cents`,
  `   ${C.green}✓${C.reset} formats yen without decimals`,
  `   ${C.red}× formats euros for a German shopper${C.reset}`,
  `     ${C.red}→ expected '€12.50' to be '12,50 €'${C.reset}`,
  "",
  ` Test Files  ${C.red}1 failed${C.reset} (1)`,
  `      Tests  ${C.red}1 failed${C.reset} | ${C.green}3 passed${C.reset} (4)`,
];

const PASSING_RUN = [
  `${C.bold} RUN ${C.reset} v3.2.4 ${C.dim}/Users/maya/code/storefront/packages/checkout${C.reset}`,
  "",
  ` ${C.green}✓${C.reset} src/format-price.test.ts ${C.dim}(4 tests) 11ms${C.reset}`,
  ` ${C.green}✓${C.reset} src/cart-total.test.ts ${C.dim}(9 tests) 18ms${C.reset}`,
  ` ${C.green}✓${C.reset} src/currencies.test.ts ${C.dim}(3 tests) 4ms${C.reset}`,
  "",
  ` Test Files  ${C.green}3 passed${C.reset} (3)`,
  `      Tests  ${C.green}16 passed${C.reset} (16)`,
];

const fixFailingTest: Scenario = {
  id: "fix-failing-test",
  title: "Fix a failing test",
  prompt:
    "The `formatPrice` test in packages/checkout started failing after the currency refactor. Can you fix it?",
  command: "terminal",
  steps: [
    {
      kind: "think",
      title: "Finding the failure",
      body: "Read `formatPrice` and its test first, then run the test to see the exact assertion.",
    },
    {
      kind: "think",
      title: "Narrowing it down",
      body: "The euro case expects German formatting, so the locale is probably hard-coded somewhere in the refactor.",
    },
    {
      kind: "tool",
      tool: "explore_code",
      input: { goal: "Find where formatPrice picks its locale" },
      output: {
        steps: [
          { kind: "search", target: "formatPrice" },
          { kind: "read", target: "src/format-price.ts" },
          { kind: "read", target: "src/format-price.test.ts" },
          { kind: "read", target: "src/currencies.ts" },
          { kind: "search", target: '"en-US"' },
        ],
      },
      runMs: 1400,
    },
    {
      kind: "tool",
      tool: "run_command",
      input: {
        command: "npx vitest run src/format-price.test.ts",
        cwd: "packages/checkout",
      },
      output: { stdout: FAILING_RUN, exitCode: 1, durationMs: 1840 },
      runMs: 1600,
    },
    {
      kind: "tool",
      tool: "show_diff",
      input: {
        filename: "packages/checkout/src/currencies.ts",
        lines: [
          {
            kind: "context",
            text: 'export type Currency = "USD" | "EUR" | "JPY"',
          },
          { kind: "context", text: "" },
          {
            kind: "added",
            text: "export const LOCALE_BY_CURRENCY: Record<Currency, string> = {",
          },
          { kind: "added", text: '  USD: "en-US",' },
          { kind: "added", text: '  EUR: "de-DE",' },
          { kind: "added", text: '  JPY: "ja-JP",' },
          { kind: "added", text: "}" },
        ],
      },
      output: { shown: true },
      runMs: 300,
    },
    {
      kind: "tool",
      tool: "show_diff",
      input: {
        filename: "packages/checkout/src/format-price.ts",
        lines: [
          {
            kind: "context",
            text: 'import type { Currency } from "./currencies"',
          },
          {
            kind: "added",
            text: 'import { LOCALE_BY_CURRENCY } from "./currencies"',
          },
          { kind: "context", text: "" },
          {
            kind: "context",
            text: "export function formatPrice(cents: number, currency: Currency) {",
          },
          {
            kind: "removed",
            text: '  return new Intl.NumberFormat("en-US", {',
          },
          {
            kind: "added",
            text: "  return new Intl.NumberFormat(LOCALE_BY_CURRENCY[currency], {",
          },
          { kind: "context", text: '    style: "currency",' },
          { kind: "context", text: "    currency," },
          { kind: "context", text: "  }).format(cents / 100)" },
          { kind: "context", text: "}" },
        ],
      },
      output: { shown: true },
      runMs: 300,
    },
    {
      kind: "tool",
      tool: "run_command",
      input: { command: "npx vitest run", cwd: "packages/checkout" },
      output: { stdout: PASSING_RUN, exitCode: 0, durationMs: 2310 },
      runMs: 1800,
    },
    {
      kind: "tool",
      tool: "list_changed_files",
      input: { base: "main" },
      output: {
        files: [
          {
            path: "packages/checkout/src/currencies.ts",
            additions: 5,
            deletions: 0,
          },
          {
            path: "packages/checkout/src/format-price.ts",
            additions: 2,
            deletions: 1,
          },
        ],
      },
      runMs: 500,
    },
    {
      kind: "tool",
      tool: "list_checkpoints",
      input: {},
      output: {
        currentId: "cp-3",
        checkpoints: [
          { id: "cp-1", label: "Before the fix", at: "10:41", files: 0 },
          {
            id: "cp-2",
            label: "Locale map in formatPrice",
            at: "10:43",
            files: 2,
          },
          { id: "cp-3", label: "All tests passing", at: "10:44", files: 2 },
        ],
      },
      runMs: 400,
    },
    {
      kind: "say",
      text: `Fixed. The refactor hard-coded \`"en-US"\` in \`formatPrice\`, so euros came out as \`€12.50\` instead of \`12,50 €\`.

• Added \`LOCALE_BY_CURRENCY\` next to the \`Currency\` type in \`currencies.ts\`
• \`formatPrice\` now picks the locale from that map
• All 16 tests in packages/checkout pass

Each step is saved as a checkpoint above, so you can roll back to before the change if you'd rather fix it another way.`,
    },
  ],
  followUps: ["Add a test for Swiss francs", "Open a pull request for this"],
};

const restoreCheckpoint: Scenario = {
  id: "restore-checkpoint",
  title: "Restore a checkpoint",
  prompt: "Restore the checkpoint",
  match: /^restore the .+ checkpoint/i,
  steps: [
    {
      kind: "think",
      title: "Rolling back",
      body: "Put the working tree back to that checkpoint and keep the later ones in the list.",
    },
    {
      kind: "say",
      text: "Done. Your files are back at that checkpoint. The later checkpoints are still listed, so you can move forward again any time.",
    },
  ],
};

const HUNK_NOTES = [
  {
    range: "@@ -8,4 +8,10 @@",
    done: "Errors carry the HTTP status as `ApiError`",
    left: "No `ApiError` class, so callers can't read the status",
  },
  {
    range: "@@ -14,3 +20,6 @@",
    done: "Requests time out after 10 seconds",
    left: "No timeout, so a stuck request waits forever",
  },
  {
    range: "@@ -18,6 +27,5 @@",
    done: "A bad JSON body throws instead of returning `undefined`",
    left: "A bad JSON body still comes back as `undefined`",
  },
];

const reviewHunks: Scenario = {
  id: "review-hunks",
  title: "Review a change hunk by hunk",
  prompt:
    "Tidy up the error handling in `src/api/client.ts`, but let me approve each change.",
  command: "review",
  steps: [
    {
      kind: "think",
      title: "Splitting the change",
      body: "Three independent fixes: a typed error, a timeout, and not swallowing JSON parse failures. Each one can be kept on its own.",
    },
    {
      kind: "tool",
      tool: "review_changes",
      input: {
        filename: "src/api/client.ts",
        hunks: [
          {
            range: "@@ -8,4 +8,10 @@",
            lines: [
              { kind: "added", text: "export class ApiError extends Error {" },
              {
                kind: "added",
                text: "  constructor(readonly status: number, message: string) {",
              },
              { kind: "added", text: "    super(message)" },
              { kind: "added", text: "  }" },
              { kind: "added", text: "}" },
              { kind: "context", text: "" },
              {
                kind: "context",
                text: "export async function request<T>(path: string, init?: RequestInit) {",
              },
            ],
          },
          {
            range: "@@ -14,3 +20,6 @@",
            lines: [
              {
                kind: "removed",
                text: "  const res = await fetch(BASE_URL + path, init)",
              },
              {
                kind: "added",
                text: "  const res = await fetch(BASE_URL + path, {",
              },
              { kind: "added", text: "    ...init," },
              {
                kind: "added",
                text: "    signal: init?.signal ?? AbortSignal.timeout(10_000),",
              },
              { kind: "added", text: "  })" },
            ],
          },
          {
            range: "@@ -18,6 +27,5 @@",
            lines: [
              {
                kind: "removed",
                text: '  if (!res.ok) throw new Error("Request failed")',
              },
              {
                kind: "added",
                text: "  if (!res.ok) throw new ApiError(res.status, await res.text())",
              },
              { kind: "removed", text: "  try {" },
              { kind: "removed", text: "    return (await res.json()) as T" },
              { kind: "removed", text: "  } catch {" },
              { kind: "removed", text: "    return undefined as T" },
              { kind: "removed", text: "  }" },
              { kind: "added", text: "  return (await res.json()) as T" },
            ],
          },
        ],
      },
    },
  ],
  answer: (_tool, result) => {
    const { kept = [], discarded = [] } = (result ?? {}) as {
      kept?: string[];
      discarded?: string[];
    };
    if (kept.length === 0) {
      return [
        {
          kind: "say",
          text: "Nothing applied; `src/api/client.ts` is unchanged. Tell me what you'd rather see and I'll draft another pass.",
        },
      ];
    }
    return [
      {
        kind: "think",
        title: "Applying the kept hunks",
        body: `Apply ${kept.length} hunk${kept.length === 1 ? "" : "s"} and leave the rest as it was.`,
      },
      {
        kind: "say",
        text: `Applied ${kept.length} of ${kept.length + discarded.length} hunks to \`src/api/client.ts\`:\n\n${HUNK_NOTES.filter(
          (note) => kept.includes(note.range),
        )
          .map((note) => `• ${note.done}`)
          .join("\n")}${
          discarded.length > 0
            ? `\n\nLeft as it was:\n\n${HUNK_NOTES.filter((note) =>
                discarded.includes(note.range),
              )
                .map((note) => `• ${note.left}`)
                .join("\n")}`
            : ""
        }`,
      },
    ];
  },
  followUps: ["Write tests for ApiError", "Use ApiError in the settings page"],
};

const deployStaging: Scenario = {
  id: "deploy-staging",
  title: "Deploy to staging",
  prompt: "Deploy the web app to staging.",
  command: "elicitation",
  steps: [
    {
      kind: "think",
      title: "Checking what the deploy needs",
      body: "The deploy server needs a region, a branch and an instance count, and whether to run migrations first.",
    },
    {
      kind: "tool",
      tool: "request_input",
      input: {
        server: "fly-deploy",
        message: "A few details for deploying `web` to staging.",
        fields: [
          {
            name: "branch",
            label: "Branch",
            kind: "text",
            value: "main",
            required: true,
          },
          {
            name: "region",
            label: "Region",
            kind: "choice",
            options: ["iad", "fra", "syd"],
            value: "fra",
          },
          {
            name: "instances",
            label: "Instances",
            kind: "choice",
            options: ["1", "2", "3"],
            value: "2",
          },
          {
            name: "migrate",
            label: "Run migrations first",
            kind: "toggle",
            value: "true",
          },
        ],
      },
    },
  ],
  answer: (_tool, result) => {
    const answer = (result ?? {}) as {
      action?: string;
      values?: Record<string, string>;
    };
    if (answer.action !== "accept") {
      return [
        {
          kind: "say",
          text: "Okay, nothing was deployed. Staging is still on yesterday's build.",
        },
      ];
    }
    const values = answer.values ?? {};
    const branch = values["branch"]?.trim() || "main";
    const region = values["region"] ?? "fra";
    const instances = values["instances"] ?? "2";
    const migrate = values["migrate"] === "true";
    const steps: ScriptStep[] = [
      {
        kind: "think",
        title: "Deploying",
        body: `Build \`${branch}\` and roll it out to ${instances} instance${instances === "1" ? "" : "s"} in ${region}.`,
      },
      {
        kind: "tool",
        tool: "run_command",
        input: {
          command: `fly deploy --app web-staging --region ${region} --vm-count ${instances}`,
        },
        output: {
          stdout: [
            `==> Building image from branch ${branch}`,
            `${C.dim}#12 [build 6/6] RUN npm run build${C.reset}`,
            `${C.dim}#12 DONE 41.3s${C.reset}`,
            ...(migrate
              ? [
                  "==> Running release command: npx prisma migrate deploy",
                  `${C.green}✓${C.reset} Applied 2 migrations: 20261127_add_order_notes, 20261128_index_sku`,
                ]
              : []),
            `==> Rolling out to ${instances} machine${instances === "1" ? "" : "s"} in ${region}`,
            `${C.green}✓${C.reset} Machine 4d89e3c2 [app] update finished: healthy`,
            ...(instances !== "1"
              ? [
                  `${C.green}✓${C.reset} Machine 9185e217 [app] update finished: healthy`,
                ]
              : []),
            ...(instances === "3"
              ? [
                  `${C.green}✓${C.reset} Machine e2865d01 [app] update finished: healthy`,
                ]
              : []),
            "",
            `Visit your app at ${C.bold}https://web-staging.fly.dev${C.reset}`,
          ],
          exitCode: 0,
          durationMs: 73400,
        },
        runMs: 2200,
      },
      {
        kind: "say",
        text: `Staging is live at \`https://web-staging.fly.dev\`, running \`${branch}\` on ${instances} machine${instances === "1" ? "" : "s"} in ${region}.${
          migrate ? "\n\n• Two migrations ran before the rollout" : ""
        }\n• Every machine passed its health check`,
      },
    ];
    return steps;
  },
  followUps: ["Show me the staging logs", "Promote this build to production"],
};

const calendarAccess: Scenario = {
  id: "calendar-access",
  title: "Find a slot on my calendar",
  prompt: "Find me a free hour next week for a 1:1 with Priya.",
  command: "permission",
  steps: [
    {
      kind: "think",
      title: "Asking first",
      body: "Finding a free hour means reading the calendar, and I don't have access yet.",
    },
    {
      kind: "tool",
      tool: "request_permission",
      input: {
        capability: "Read your calendar",
        requester: "Scheduling assistant",
        reach: [
          "See event times and titles on your work calendar",
          "Only the week of Nov 30 to Dec 4",
          "No creating, editing or deleting events",
        ],
      },
    },
  ],
  answer: (_tool, result) => {
    const scope = (result as { scope?: string } | undefined)?.scope;
    if (scope === "denied") {
      return [
        {
          kind: "say",
          text: "No problem, I won't look. If you tell me roughly when you're busy next week, I can still suggest times to offer Priya.",
        },
      ];
    }
    return [
      {
        kind: "think",
        title: "Reading next week",
        body: "Look for hour-long gaps inside working hours, skipping the Thursday offsite.",
      },
      {
        kind: "say",
        text: `You have four open hours next week that fit a 1:1:

• Mon Nov 30, 2:00–3:00 pm
• Tue Dec 1, 10:00–11:00 am
• Wed Dec 2, 4:00–5:00 pm
• Fri Dec 4, 11:00 am–12:00 pm

Thursday is blocked by the team offsite. Tuesday morning is the only slot with no meeting right before it.`,
      },
    ];
  },
  followUps: ["Send Priya the Tuesday slot", "Make it a recurring weekly 1:1"],
};

const BOOKING_STEPS = [
  { id: "s1", action: "click", target: "Party size: 2 guests", x: 14, y: 50 },
  { id: "s2", action: "click", target: "Date: Friday, Dec 4", x: 42, y: 50 },
  { id: "s3", action: "click", target: "Time: 7:30 pm", x: 66, y: 50 },
  { id: "s4", action: "click", target: "Find a table", x: 86, y: 50 },
  {
    id: "s5",
    action: "click",
    target: "7:30 pm, main dining room",
    x: 41,
    y: 72,
  },
  { id: "s6", action: "type", target: "Name: Maya Chen", x: 22, y: 88 },
  { id: "s7", action: "click", target: "Confirm reservation", x: 82, y: 88 },
];

const bookTable: Scenario = {
  id: "book-table",
  title: "Book a table in the browser",
  prompt:
    "Book a table for two at Fern & Ash on Alberta Street this Friday at 7:30.",
  command: "computer",
  steps: [
    {
      kind: "think",
      title: "Planning the clicks",
      body: "Their booking page has party size, date and time pickers, then a list of open slots. Friday is Dec 4.",
    },
    {
      kind: "tool",
      tool: "use_computer",
      input: {
        task: "Book a table for 2 on Fri Dec 4 at 7:30 pm",
        url: "fernandash.com/reserve",
      },
      output: {
        steps: BOOKING_STEPS,
        durationMs: 38000,
        outcome: "Confirmed, reference FA-20417",
      },
      runMs: 2400,
    },
    {
      kind: "say",
      text: `Booked: a table for two at Fern & Ash, Friday Dec 4 at 7:30 pm, in the main dining room.

• Reference \`FA-20417\`
• Under the name Maya Chen
• Free to cancel until 24 hours before`,
    },
  ],
  followUps: ["Add it to my calendar", "Ask them for a window seat"],
};

const runSnippet: Scenario = {
  id: "run-snippet",
  title: "Run a Python snippet",
  prompt: "How many Friday the 13ths are there in 2026? Check it with code.",
  command: "code-runner",
  steps: [
    {
      kind: "think",
      title: "Checking every month",
      body: "Loop over the 13th of each month and keep the ones that land on a Friday.",
    },
    {
      kind: "tool",
      tool: "run_code",
      input: {
        language: "python",
        code: `from datetime import date

fridays = [date(2026, m, 13) for m in range(1, 13)
           if date(2026, m, 13).weekday() == 4]
for d in fridays:
    print(d.strftime("%A, %B %d"))
print(len(fridays), "in total")`,
      },
      output: {
        stdout: [
          "Friday, February 13",
          "Friday, March 13",
          "Friday, November 13",
          "3 in total",
        ],
        durationMs: 38,
      },
      runMs: 1100,
    },
    {
      kind: "say",
      text: "There are three in 2026: February 13, March 13 and November 13. February and March line up because February 2026 has exactly 28 days, so both months start on the same weekday.",
    },
  ],
  followUps: ["Which year has the most?", "Do the same for 2027"],
};

const CHANGELOG_URL = "https://api.northwind.dev/v1/changelog?limit=5";

const fetchChangelog: Scenario = {
  id: "fetch-changelog",
  title: "Retry a failed request",
  prompt: "Pull the last five entries from our changelog feed.",
  command: "tool-error",
  steps: [
    {
      kind: "think",
      title: "Fetching the feed",
      body: "The changelog API returns the newest entries first, so limit it to five.",
    },
    {
      kind: "tool",
      tool: "fetch_url",
      input: { url: CHANGELOG_URL },
      error:
        "503 Service Unavailable: upstream timed out after 10s. Retry-After: 30",
      runMs: 1800,
    },
    {
      kind: "say",
      text: "The changelog API timed out, so I couldn't read the feed. It asked for a retry after 30 seconds; you can retry from the card above or skip it.",
    },
  ],
  followUps: ["Check the API status page"],
};

const retryChangelog: Scenario = {
  id: "retry-changelog",
  title: "Fetch the changelog again",
  prompt: `Try fetching ${CHANGELOG_URL} again`,
  match: /^try fetching .+ again/i,
  steps: [
    {
      kind: "think",
      title: "Trying again",
      body: "The retry window has passed, so request the feed once more.",
    },
    {
      kind: "tool",
      tool: "fetch_url",
      input: { url: CHANGELOG_URL },
      output: {
        status: 200,
        entries: [
          { date: "2026-11-27", title: "Order notes on invoices" },
          { date: "2026-11-24", title: "Faster SKU search" },
          { date: "2026-11-19", title: "Webhook retries with backoff" },
          { date: "2026-11-12", title: "Dark mode for the dashboard" },
          { date: "2026-11-05", title: "CSV export for refunds" },
        ],
      },
      runMs: 1200,
    },
    {
      kind: "say",
      text: `That worked. The last five entries:

• Nov 27: Order notes on invoices
• Nov 24: Faster SKU search
• Nov 19: Webhook retries with backoff
• Nov 12: Dark mode for the dashboard
• Nov 5: CSV export for refunds`,
    },
  ],
  followUps: ["Draft a release email from these"],
};

const skipChangelog: Scenario = {
  id: "skip-changelog",
  title: "Skip the failed request",
  prompt: "Skip it and carry on without that page",
  match: /^skip it and carry on/i,
  steps: [
    {
      kind: "say",
      text: "Skipped. I'll leave the changelog out; ask again whenever the API is back.",
    },
  ],
};

export const toolUseFamily: ToolFamily = {
  id: "tool-use",
  label: "Tool use",
  liveTools,
  scenarios: [
    fixFailingTest,
    reviewHunks,
    deployStaging,
    calendarAccess,
    bookTable,
    runSnippet,
    fetchChangelog,
    retryChangelog,
    restoreCheckpoint,
    skipChangelog,
  ],
};
