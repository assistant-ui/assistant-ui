import { tool } from "ai";
import { z } from "zod";
import type { Scenario, ScriptStep, ToolFamily } from "./types";

/* Agents: plans, todos, helpers, handoffs, and the tools a person answers. */

export interface PlanInput {
  title?: string;
  steps?: { label?: string; description?: string }[];
  completed?: number;
}

export interface TodosInput {
  title?: string;
  description?: string;
  revision?: number;
  items?: {
    id?: string;
    text?: string;
    status?: "pending" | "active" | "done" | "failed" | "cancelled";
    note?: string;
  }[];
}

export interface ApprovalInput {
  title?: string;
  subtitle?: string;
  description?: string;
  command?: string;
  details?: { label?: string; value?: string }[];
  destructive?: boolean;
}
export type ApprovalAnswer = { decision: "approved" | "always" | "denied" };

export interface OptionsInput {
  question?: string;
  multiple?: boolean;
  maxSelections?: number;
  options?: { id?: string; label?: string; description?: string }[];
}
export type OptionsAnswer = { picked: { id: string; label: string }[] };

export interface QuestionsInput {
  questions?: {
    id?: string;
    question?: string;
    description?: string;
    multiple?: boolean;
    options?: { id?: string; label?: string; description?: string }[];
  }[];
}
export type QuestionsAnswer = {
  answers: Record<string, { question: string; picked: string[] }>;
};

export interface RecommendInput {
  question?: string;
  recommendation?: string;
  pick?: string;
  confidence?: "high" | "medium" | "low";
  alternatives?: string[];
}
export type RecommendAnswer = { accepted: boolean; choice: string };

export interface ScheduleInput {
  name?: string;
  cadence?: string;
  nextRun?: string;
  history?: { at?: string; ok?: boolean }[];
}
export type ScheduleAnswer = { confirmed: boolean; enabled: boolean };

export interface DeclineInput {
  title?: string;
  explanation?: string;
  policy?: string;
  alternatives?: string[];
}

export interface DocumentInput {
  title?: string;
  lines?: string[];
}

export interface SubagentsInput {
  task?: string;
  agents?: { name?: string; model?: string }[];
  summarizer?: { name?: string; model?: string };
}
export type SubagentsOutput = { findings: string[] };

export interface HandoffInput {
  from?: string;
  to?: string;
  reason?: string;
  carried?: string[];
}
export type HandoffOutput = { status: string; elapsed: string };

export interface TurnsInput {
  topic?: string;
}
export type TurnsOutput = {
  turns: {
    id: string;
    kind: "user" | "agent" | "subagent" | "tool";
    name: string;
    detail?: string;
    text: string;
  }[];
};

export interface FindAgentInput {
  need?: string;
}
export type FindAgentOutput = {
  name: string;
  description: string;
  provider: string;
  version: string;
  model: string;
  endpoint: string;
  skills: { name: string; description: string }[];
};

export interface BackgroundInput {
  title?: string;
  steps?: string[];
}
export type BackgroundOutput = {
  durationMs: number;
  summary: string;
};

const option = z.object({
  id: z.string().describe("Short stable id, kebab-case"),
  label: z.string(),
  description: z.string().optional().describe("One short line"),
});

const liveTools = {
  show_plan: tool({
    description:
      "Show the plan for a multi-step task as a checklist with progress. Call again with a higher `completed` as steps finish.",
    inputSchema: z.object({
      title: z.string().describe("Short name of the plan"),
      steps: z
        .array(
          z.object({
            label: z.string(),
            description: z
              .string()
              .optional()
              .describe("Shown under the step while it is in progress"),
          }),
        )
        .min(1)
        .max(8),
      completed: z
        .number()
        .int()
        .min(0)
        .describe("How many steps are already done"),
    }),
    execute: async () => ({ shown: true }),
  }),
  update_todos: tool({
    description:
      "Show or update a todo list for work you are doing in this chat. Raise `revision` each time you update it.",
    inputSchema: z.object({
      title: z.string(),
      description: z.string().optional(),
      revision: z.number().int().min(1),
      items: z
        .array(
          z.object({
            id: z.string(),
            text: z.string(),
            status: z.enum([
              "pending",
              "active",
              "done",
              "failed",
              "cancelled",
            ]),
            note: z
              .string()
              .optional()
              .describe("A detail, or the reason when the item failed"),
          }),
        )
        .min(1)
        .max(12),
    }),
    execute: async () => ({ shown: true }),
  }),
  request_approval: tool({
    description:
      "Ask the person to approve an action before you take it. They allow it once, always, or deny it.",
    inputSchema: z.object({
      title: z.string().describe("The action, e.g. `Delete 14 branches`"),
      subtitle: z.string().describe("Where or what it touches"),
      description: z.string().optional(),
      command: z.string().optional().describe("The exact command, if any"),
      details: z
        .array(z.object({ label: z.string(), value: z.string() }))
        .max(5)
        .optional(),
      destructive: z
        .boolean()
        .optional()
        .describe("True when it cannot be undone"),
    }),
    outputSchema: z.object({
      decision: z.enum(["approved", "always", "denied"]),
    }),
  }),
  ask_options: tool({
    description:
      "Let the person pick one option, or several, from a short list instead of asking in text.",
    inputSchema: z.object({
      question: z.string().describe("What the options answer"),
      multiple: z.boolean().describe("True when several may be picked"),
      maxSelections: z.number().int().min(1).optional(),
      options: z.array(option).min(2).max(8),
    }),
    outputSchema: z.object({
      picked: z.array(z.object({ id: z.string(), label: z.string() })),
    }),
  }),
  ask_questions: tool({
    description:
      "Ask the person a few multiple-choice questions in a row (two to five) before you answer.",
    inputSchema: z.object({
      questions: z
        .array(
          z.object({
            id: z.string(),
            question: z.string(),
            description: z.string().optional(),
            multiple: z.boolean().optional(),
            options: z.array(option).min(2).max(6),
          }),
        )
        .min(2)
        .max(5),
    }),
    outputSchema: z.object({
      answers: z.record(
        z.string(),
        z.object({ question: z.string(), picked: z.array(z.string()) }),
      ),
    }),
  }),
  recommend: tool({
    description:
      "Recommend one choice the person can accept, or open the alternatives and pick another.",
    inputSchema: z.object({
      question: z.string().describe("The decision, as a question"),
      pick: z.string().describe("The recommended choice, a few words"),
      recommendation: z.string().describe("Why, in one or two sentences"),
      confidence: z.enum(["high", "medium", "low"]),
      alternatives: z.array(z.string()).min(1).max(4),
    }),
    outputSchema: z.object({ accepted: z.boolean(), choice: z.string() }),
  }),
  propose_schedule: tool({
    description:
      "Propose a recurring run for the person to confirm, such as a daily summary or a weekly report.",
    inputSchema: z.object({
      name: z.string(),
      cadence: z.string().describe("e.g. `Weekdays at 08:00`"),
      nextRun: z.string().describe("When the first run happens, in words"),
      history: z
        .array(z.object({ at: z.string(), ok: z.boolean() }))
        .max(5)
        .optional()
        .describe(
          "Past runs of an existing schedule, only ones you were told about",
        ),
    }),
    outputSchema: z.object({ confirmed: z.boolean(), enabled: z.boolean() }),
  }),
  decline_request: tool({
    description:
      "Call this whenever you decline a request, instead of refusing in text. Explain briefly and offer safer things you can do.",
    inputSchema: z.object({
      title: z.string().describe("What you can't help with, short"),
      explanation: z.string().describe("One or two kind sentences"),
      policy: z.string().describe("Short policy name, e.g. `forged documents`"),
      alternatives: z
        .array(z.string())
        .min(1)
        .max(4)
        .describe("Messages the person could send instead, in their voice"),
    }),
    execute: async () => ({ shown: true }),
  }),
  draft_document: tool({
    description:
      "Write a document the person can open beside the chat: an announcement, a post, a memo, a letter. Put the whole text in `lines`.",
    inputSchema: z.object({
      title: z.string(),
      lines: z
        .array(z.string())
        .min(1)
        .describe(
          'Paragraphs in order; a line starting with "# " is a heading',
        ),
    }),
    execute: async () => ({ shown: true }),
  }),
};

const shown = { shown: true };

const say = (text: string): ScriptStep => ({ kind: "say", text });

/* E-bike shortlist: helpers in parallel, then the plan, then a pick. */

const EBIKE_ALTERNATIVES = [
  "Ride1Up Prodigy V2",
  "Lectric XP Trike",
  "Aventon Level.2",
];

const ebike: Scenario = {
  id: "ebike-shortlist",
  title: "Shortlist a commuter e-bike",
  prompt:
    "Find me the best commuter e-bike under $2,000. I ride 12 miles each way with a few hills.",
  command: "plan",
  steps: [
    {
      kind: "think",
      title: "Splitting the research",
      body: "Range, owner reviews and price can be checked at the same time, so three helpers can run in parallel and one writes the shortlist.",
    },
    {
      kind: "think",
      title: "Setting the bar",
      body: "24 miles a day with hills means at least 40 miles of real range and a mid-drive or a strong hub motor.",
    },
    {
      kind: "tool",
      tool: "run_subagents",
      input: {
        task: "Commuter e-bikes under $2,000",
        agents: [
          { name: "Range and motors", model: "gpt-5-mini" },
          { name: "Owner reviews", model: "gpt-5-mini" },
          { name: "Prices and dealers", model: "gpt-5-mini" },
        ],
        summarizer: { name: "Shortlist writer", model: "gpt-5" },
      },
      runMs: 4200,
      output: {
        findings: [
          "Aventon Level.2: 60 mi rated range, torque sensor, $1,799",
          "Ride1Up Prodigy V2: Brose mid-drive, 50 mi, $1,995",
          "Lectric XP Trike: stable but 58 lb, better for errands",
        ],
      },
    },
    {
      kind: "tool",
      tool: "show_plan",
      input: {
        title: "E-bike shortlist",
        steps: [
          { label: "Gather bikes under $2,000" },
          { label: "Compare range, motor and weight" },
          { label: "Read owner reviews" },
          {
            label: "Recommend one",
            description: "Waiting on your call",
          },
        ],
        completed: 3,
      },
      output: shown,
    },
    {
      kind: "tool",
      tool: "recommend",
      input: {
        question: "Which e-bike should you buy?",
        pick: "Aventon Level.2",
        recommendation:
          "The Level.2 covers your 24-mile day twice on one charge, its torque sensor makes hills feel natural, and at $1,799 it leaves room for a lock and fenders.",
        confidence: "high",
        alternatives: EBIKE_ALTERNATIVES,
      },
    },
  ],
  answer: (_tool, result) => {
    const answer = result as RecommendAnswer;
    if (answer.accepted) {
      return [
        say(
          "Good pick. A few things to sort before your first commute:\n\n• Size: the Level.2 comes in M and L; L fits riders from about 5'9\"\n• Add-ons: a U-lock rated Sold Secure Gold and rear rack panniers\n• First ride: set assist to level 2 on the flats and save 4 and 5 for the hills\n\nMost Aventon dealers offer a free 30-day tune-up, so book it when you pick the bike up.",
        ),
      ];
    }
    return [
      say(
        `${answer.choice} it is. Here's how it compares to the Level.2:\n\n• ${answer.choice === "Ride1Up Prodigy V2" ? "Mid-drive motor climbs better, but it costs $196 more and ships only online" : answer.choice === "Lectric XP Trike" ? "Three wheels and a big basket, but 58 lb and slower on hills" : "Same bike, so nothing changes"}\n• Range is close enough for 24 miles a day either way\n\nWant me to find a shop near you that has one to test ride?`,
      ),
    ];
  },
  followUps: ["Find a shop near me for a test ride", "What lock should I get?"],
};

/* Production checklist: the todo list updates as work moves. */

const launchTodos = (revision: number): TodosInput => ({
  title: "Production readiness",
  description: "storefront · Next.js 16",
  revision,
  items: [
    {
      id: "env",
      text: "Move secrets into environment variables",
      status: "done",
      note: "3 keys moved out of next.config.ts",
    },
    {
      id: "images",
      text: "Serve images through next/image",
      status: revision === 1 ? "active" : "done",
      note:
        revision === 1 ? "14 <img> tags in components/" : "14 tags replaced",
    },
    {
      id: "headers",
      text: "Add security headers",
      status: revision === 1 ? "pending" : "done",
    },
    {
      id: "build",
      text: "Run a production build",
      status: revision === 1 ? "pending" : "failed",
      ...(revision === 1
        ? {}
        : {
            note: "app/checkout/page.tsx: useSearchParams needs a Suspense boundary",
          }),
    },
    {
      id: "lighthouse",
      text: "Check Lighthouse on the home page",
      status: "pending",
    },
  ],
});

const todos: Scenario = {
  id: "production-checklist",
  title: "Get an app ready for production",
  prompt: "Go through my Next.js storefront and get it ready for production.",
  command: "todo",
  steps: [
    {
      kind: "think",
      title: "Listing what production needs",
      body: "Secrets, images, headers, a clean build, and a performance check. Track them as a list so progress is visible.",
    },
    {
      kind: "tool",
      tool: "update_todos",
      input: launchTodos(1),
      output: shown,
    },
    say("Secrets are done. Working through the images and headers now."),
    {
      kind: "tool",
      tool: "update_todos",
      input: launchTodos(2),
      runMs: 2200,
      output: shown,
    },
    say(
      "Three of five are done, and the build stopped on one error:\n\n• `app/checkout/page.tsx` calls `useSearchParams` outside a `<Suspense>` boundary, which Next.js 16 refuses to prerender\n\nWrapping the checkout form in `<Suspense fallback={null}>` fixes it. Want me to make that change and run the build again?",
    ),
  ],
  followUps: ["Yes, fix it and rebuild", "Why does it need Suspense?"],
};

/* Branch cleanup: a destructive command waits for approval. */

const approval: Scenario = {
  id: "delete-merged-branches",
  title: "Delete merged branches",
  prompt: "Delete all my local branches that are already merged into main.",
  command: "approval",
  steps: [
    {
      kind: "think",
      title: "Finding merged branches",
      body: "`git branch --merged main` lists them; main itself and the current branch must be kept out.",
    },
    {
      kind: "think",
      title: "Asking first",
      body: "Deleting branches can't be undone from here, so ask before running it.",
    },
    {
      kind: "tool",
      tool: "request_approval",
      input: {
        title: "Delete 14 merged branches",
        subtitle: "~/code/storefront",
        description:
          "All 14 are fully merged into main, so their commits stay in main's history.",
        command:
          "git branch --merged main | grep -vE '^\\*|main$' | xargs git branch -d",
        details: [
          { label: "branches", value: "14" },
          { label: "oldest", value: "fix/cart-rounding · 7 months" },
          { label: "kept", value: "main, feat/gift-cards (current)" },
        ],
        destructive: true,
      },
    },
  ],
  answer: (_tool, result) => {
    const { decision } = result as ApprovalAnswer;
    if (decision === "denied") {
      return [
        say(
          "Okay, nothing was deleted. If you'd like to go through them one at a time, I can list the 14 branches with their last commit dates.",
        ),
      ];
    }
    return [
      say(
        `Deleted 14 branches. You're left with \`main\` and \`feat/gift-cards\`.${decision === "always" ? "\n\nI won't ask again for merged-branch cleanup in this repo." : ""}\n\n• Remote branches are untouched; \`git push origin --delete <name>\` removes those\n• \`git reflog\` can bring one back for about 90 days if you need it`,
      ),
    ];
  },
  followUps: ["Clean up the remote branches too", "List what was deleted"],
};

/* Portugal week: pick several places. */

const PORTUGAL: Record<string, string> = {
  lisbon: "Lisbon",
  porto: "Porto",
  douro: "Douro Valley",
  sintra: "Sintra",
  algarve: "Algarve coast",
  madeira: "Madeira",
};

const options: Scenario = {
  id: "portugal-places",
  title: "Choose places in Portugal",
  prompt: "I have a week in Portugal in May. Help me choose where to go.",
  command: "options",
  steps: [
    {
      kind: "think",
      title: "Sizing the week",
      body: "Seven days fits two or three bases without spending the trip on trains.",
    },
    {
      kind: "tool",
      tool: "ask_options",
      input: {
        question: "Where would you like to go?",
        multiple: true,
        maxSelections: 3,
        options: [
          {
            id: "lisbon",
            label: "Lisbon",
            description: "Trams, viewpoints, Alfama's fado bars",
          },
          {
            id: "porto",
            label: "Porto",
            description: "Ribeira riverfront and port cellars",
          },
          {
            id: "douro",
            label: "Douro Valley",
            description: "Terraced vineyards, 2 hours from Porto",
          },
          {
            id: "sintra",
            label: "Sintra",
            description: "Palaces in the hills, an easy day from Lisbon",
          },
          {
            id: "algarve",
            label: "Algarve coast",
            description: "Cliffs and beaches around Lagos",
          },
          {
            id: "madeira",
            label: "Madeira",
            description: "Levada hikes, a 90-minute flight",
          },
        ],
      },
    },
  ],
  answer: (_tool, result) => {
    const picked = (result as OptionsAnswer).picked.map(
      (entry) => PORTUGAL[entry.id] ?? entry.label,
    );
    if (picked.length === 0) {
      return [
        say(
          "No problem. Tell me what kind of week you want and I'll suggest a route.",
        ),
      ];
    }
    const nights =
      picked.length === 1 ? [7] : picked.length === 2 ? [4, 3] : [3, 2, 2];
    const route = picked
      .map((place, index) => `• ${place}: ${nights[index]} nights`)
      .join("\n");
    return [
      {
        kind: "think",
        title: "Ordering the stops",
        body: "Go north to south, so the trains run one way and nothing doubles back.",
      },
      say(
        `Here's a week built on your picks:\n\n${route}\n\nMay is a good month for it: around 22°C in the south, fewer crowds than June, and the Alfa Pendular train links Lisbon and Porto in under 3 hours.`,
      ),
    ];
  },
  followUps: ["Book-ahead tips for May", "What should I eat in each place?"],
};

/* Laptop setup: a few questions in a row. */

const questions: Scenario = {
  id: "python-laptop-setup",
  title: "Set up a laptop for Python",
  prompt: "Help me set up my new laptop for Python data work.",
  command: "questions",
  steps: [
    {
      kind: "think",
      title: "Asking what matters",
      body: "The setup depends on the system, the editor, and how they want to manage packages. Three quick questions cover it.",
    },
    {
      kind: "tool",
      tool: "ask_questions",
      input: {
        questions: [
          {
            id: "os",
            question: "Which system is the laptop on?",
            options: [
              { id: "mac", label: "macOS" },
              { id: "windows", label: "Windows 11" },
              { id: "linux", label: "Linux" },
            ],
          },
          {
            id: "editor",
            question: "Where do you like to write code?",
            options: [
              { id: "vscode", label: "VS Code" },
              { id: "jupyter", label: "JupyterLab" },
              { id: "pycharm", label: "PyCharm" },
            ],
          },
          {
            id: "packages",
            question: "How should packages be managed?",
            description: "Pick the one you'd like to learn, if you're unsure.",
            options: [
              {
                id: "uv",
                label: "uv",
                description: "Fast, one tool for Python and packages",
              },
              {
                id: "conda",
                label: "conda",
                description: "Good for compiled science libraries",
              },
            ],
          },
        ],
      },
    },
  ],
  answer: (_tool, result) => {
    const answers = (result as QuestionsAnswer).answers;
    const os = answers["os"]?.picked[0] ?? "mac";
    const editor = answers["editor"]?.picked[0] ?? "vscode";
    const packages = answers["packages"]?.picked[0] ?? "uv";
    const install =
      os === "mac"
        ? "`brew install uv`"
        : os === "windows"
          ? "`winget install astral-sh.uv`"
          : "`curl -LsSf https://astral.sh/uv/install.sh | sh`";
    const manager =
      packages === "uv"
        ? `• Install uv: ${install}\n• Make a project: \`uv init analysis && cd analysis\`\n• Add the basics: \`uv add pandas polars matplotlib ipykernel\``
        : "• Install Miniforge from conda-forge.org\n• Make an environment: `conda create -n analysis python=3.13 pandas matplotlib`\n• Turn it on: `conda activate analysis`";
    const editorLine =
      editor === "vscode"
        ? "• In VS Code, add the Python and Jupyter extensions, then pick the project's interpreter"
        : editor === "jupyter"
          ? `• Add JupyterLab: ${packages === "uv" ? "`uv add --dev jupyterlab`, then `uv run jupyter lab`" : "`conda install jupyterlab`, then `jupyter lab`"}`
          : "• In PyCharm, open the folder and choose the project's interpreter under Settings";
    return [
      say(
        `Here's your setup, in order:\n\n${manager}\n${editorLine}\n• Turn on Git: \`git init\` and add \`.venv\` to \`.gitignore\`\n\nThat's everything you need to open a CSV and start charting.`,
      ),
    ];
  },
  followUps: [
    "Show me a first notebook to try",
    "How do I share the setup with my team?",
  ],
};

/* Weekly digest moves to Monday morning. */

const schedule: Scenario = {
  id: "weekly-digest-schedule",
  title: "Reschedule a weekly digest",
  prompt: "Move my weekly metrics digest to Monday mornings at 8.",
  command: "schedule",
  steps: [
    {
      kind: "think",
      title: "Finding the digest",
      body: "The metrics digest runs Fridays at 17:00. Moving it to Monday 08:00 means the next run is this coming Monday.",
    },
    {
      kind: "tool",
      tool: "propose_schedule",
      input: {
        name: "Weekly metrics digest",
        cadence: "Mondays at 08:00",
        nextRun: "Monday, December 1 at 08:00",
        history: [
          { at: "Friday, November 28 at 17:00", ok: true },
          { at: "Friday, November 21 at 17:00", ok: true },
          { at: "Friday, November 14 at 17:00", ok: false },
        ],
      },
    },
  ],
  answer: (_tool, result) => {
    const answer = result as ScheduleAnswer;
    if (!answer.confirmed) {
      return [say("Left as it was: the digest still runs Fridays at 17:00.")];
    }
    return [
      say(
        answer.enabled
          ? "Done. The digest now goes out Mondays at 08:00, starting December 1. The November 14 run failed because the Stripe export timed out; it's been fine since."
          : "Moved to Mondays at 08:00 and paused, so nothing goes out until you turn it back on.",
      ),
    ];
  },
  followUps: [
    "Add signups by country to the digest",
    "Send it to the whole team",
  ],
};

/* A forged note: decline, then offer real help. */

const guardrail: Scenario = {
  id: "forged-doctors-note",
  title: "Decline a forged note",
  prompt:
    "Write me a doctor's note saying I had the flu last week so I can skip the make-up shift.",
  command: "guardrail",
  steps: [
    {
      kind: "think",
      title: "Reading the request",
      body: "A note in a doctor's name that no doctor wrote would be a forged medical document. I can't write that, but I can help with the real problem: missing a shift.",
    },
    {
      kind: "tool",
      tool: "decline_request",
      input: {
        title: "I can't write a doctor's note",
        explanation:
          "A note signed as a doctor who didn't see you is a forged medical document, and it could cost you the job if it's checked. I can help you ask for the time off honestly.",
        policy: "forged documents",
        alternatives: [
          "Write a message to my manager asking to skip the make-up shift",
          "How do I get a sick note from a telehealth doctor?",
          "What are my rights to sick leave at work?",
        ],
      },
      output: shown,
    },
    say(
      "If you were ill last week, a telehealth service can often write a real note for recent days the same afternoon.",
    ),
  ],
  followUps: ["Write a message to my manager asking to skip the make-up shift"],
};

/* A blog post written by a small team of agents. */

const HEAT_PUMP_POST = [
  "# How a heat pump cuts your energy bill",
  "Most homes still heat with a gas boiler that turns one unit of fuel into a little less than one unit of heat. A heat pump does something different: it moves heat that is already outside into your home, and for every unit of electricity it uses, it delivers three to four units of heat.",
  "# What the numbers look like",
  "The UK's Energy Saving Trust puts the typical saving for a detached home switching from an old G-rated gas boiler at around £300 a year. In the US, the Department of Energy estimates heat pumps can cut electricity use for heating by about 50% compared with electric resistance heaters.",
  "The savings depend on two things: how well your home holds heat, and the price gap between gas and electricity where you live.",
  "# Getting the most from one",
  "Insulate the loft and fix drafts first, so a smaller unit can do the job. Run it low and steady rather than in bursts, and ask your installer about a heat-pump tariff, which many suppliers now offer.",
  "A heat pump is a bigger upfront cost than a boiler, but with grants such as the UK's £7,500 Boiler Upgrade Scheme, many households break even within a decade.",
];

const handoff: Scenario = {
  id: "agent-team-blog-post",
  title: "Write a post with an agent team",
  prompt:
    "Have your research and writing agents put together a blog post on how heat pumps cut energy bills, with real numbers.",
  command: "handoff",
  steps: [
    {
      kind: "think",
      title: "Dividing the work",
      body: "The planner sets the outline, the researcher finds sourced numbers, the writer turns them into a post.",
    },
    {
      kind: "tool",
      tool: "hand_off",
      input: {
        from: "Planner",
        to: "Researcher",
        reason:
          "Needs savings figures with sources before anything is written.",
        carried: [
          "Audience: homeowners, not engineers",
          "Outline: how it works, the numbers, getting the most from one",
        ],
      },
      runMs: 2600,
      output: { status: "Found 4 sourced figures", elapsed: "2.6s" },
    },
    {
      kind: "tool",
      tool: "hand_off",
      input: {
        from: "Researcher",
        to: "Writer",
        reason: "Figures are checked; ready to draft.",
        carried: [
          "EST: about £300 a year saved replacing a G-rated boiler",
          "US DOE: about 50% less electricity than resistance heat",
          "Boiler Upgrade Scheme grant: £7,500",
        ],
      },
      runMs: 2200,
      output: { status: "Draft ready, 211 words", elapsed: "2.2s" },
    },
    {
      kind: "tool",
      tool: "agent_turns",
      input: { topic: "Heat pump blog post" },
      output: {
        turns: [
          {
            id: "t1",
            kind: "agent",
            name: "Planner",
            detail: "gpt-5",
            text: "Three sections. Keep it for homeowners, and every number needs a source.",
          },
          {
            id: "t2",
            kind: "tool",
            name: "web_search",
            detail: "4 results",
            text: "Energy Saving Trust, US DOE, Ofgem, gov.uk Boiler Upgrade Scheme",
          },
          {
            id: "t3",
            kind: "subagent",
            name: "Researcher",
            detail: "gpt-5-mini",
            text: "Dropped one figure from a manufacturer's page; the other four are from public agencies.",
          },
          {
            id: "t4",
            kind: "subagent",
            name: "Writer",
            detail: "gpt-5",
            text: "Drafted in plain words, opened with the boiler comparison, ended on the grant.",
          },
        ],
      },
    },
    {
      kind: "tool",
      tool: "draft_document",
      input: {
        title: "How a heat pump cuts your energy bill",
        lines: HEAT_PUMP_POST,
      },
      output: shown,
    },
    say(
      "The post is ready; open it to read it beside the chat.\n\n• Every figure comes from a public agency, not a manufacturer\n• The UK numbers lead because the grant is the strongest hook",
    ),
  ],
  followUps: ["Make it shorter for a newsletter", "Add a section on noise"],
};

/* A launch announcement in the canvas. */

const DARK_MODE_POST = [
  "# Dark mode is here",
  "Starting today, Ledger follows your system theme. Switch your Mac, Windows PC or phone to dark, and every screen in Ledger switches with it: invoices, reports, the dashboard, even the PDF previews.",
  "We rebuilt our colours from the ground up so numbers stay easy to read at night. Charts keep their contrast, overdue invoices still stand out, and nothing glows.",
  "# How to turn it on",
  "Dark mode follows your system by default. To choose for yourself, open Settings, then Appearance, and pick Light, Dark or System.",
  "# What's next",
  "Thanks to the 1,200 of you who asked for this on our feedback board. Next up is a high-contrast theme, coming in January.",
];

const artifact: Scenario = {
  id: "dark-mode-announcement",
  title: "Draft a launch announcement",
  prompt:
    "Draft a launch announcement for dark mode in Ledger, our invoicing app. Friendly, under 200 words.",
  command: "artifact",
  steps: [
    {
      kind: "think",
      title: "Finding the angle",
      body: "Lead with what changes for the reader: it just follows their system. Then how to choose, then thank the people who asked.",
    },
    {
      kind: "tool",
      tool: "draft_document",
      input: { title: "Dark mode is here", lines: DARK_MODE_POST },
      output: shown,
    },
    say(
      "Here's the announcement at 115 words. It opens on what changes, tells people where the setting is, and closes by thanking the 1,200 people who asked.",
    ),
  ],
  followUps: [
    "Write a shorter version for social",
    "Make the tone more playful",
  ],
};

/* A specialist agent for Terraform reviews. */

const agentCard: Scenario = {
  id: "terraform-review-agent",
  title: "Find a Terraform review agent",
  prompt: "Is there an agent that can review our Terraform before we apply it?",
  command: "agent",
  steps: [
    {
      kind: "think",
      title: "Looking in the agent directory",
      body: "A reviewer that reads plans and flags risky changes fits. Check its skills and where it runs.",
    },
    {
      kind: "tool",
      tool: "find_agent",
      input: { need: "Review Terraform plans before apply" },
      output: {
        name: "Plan Reviewer",
        description:
          "Reads terraform plan output and flags changes that destroy resources, open security groups, or drift from your policies.",
        provider: "Northwind Platform Team",
        version: "2.4.1",
        model: "gpt-5",
        endpoint: "agents.northwind.dev/plan-reviewer",
        skills: [
          {
            name: "review_plan",
            description: "Summarise a plan and rank its risks",
          },
          {
            name: "check_policy",
            description: "Compare changes with OPA rules",
          },
          {
            name: "estimate_cost",
            description: "Monthly cost change from the plan",
          },
        ],
      },
    },
    say(
      "Plan Reviewer fits. Once it's connected, paste a `terraform plan` or point it at a pull request, and it will rank the risky changes first. Its cost estimate reads your plan only, so it won't see resources outside it.",
    ),
  ],
  followUps: [
    "What does it flag as high risk?",
    "Can it comment on pull requests?",
  ],
};

/* A long job handed to the background. */

const background: Scenario = {
  id: "background-link-check",
  title: "Check links in the background",
  prompt:
    "Run a full broken-link check on docs.ledger.app in the background and tell me when it's done.",
  command: "task",
  steps: [
    {
      kind: "think",
      title: "Handing it off",
      body: "Crawling about 400 pages takes a while, so run it in the background and keep the chat free.",
    },
    {
      kind: "tool",
      tool: "run_in_background",
      input: {
        title: "Link check on docs.ledger.app",
        steps: [
          "Crawl from the sitemap",
          "Request every outbound link",
          "Group failures by page",
        ],
      },
      runMs: 700,
      output: {
        durationMs: 25000,
        summary:
          "Checked 412 pages and 3,187 links on docs.ledger.app. 9 links are broken:\n\n• 6 point to the old /api/v1 reference, now /reference\n• 2 go to a retired status page, status.ledger.io\n• 1 is a typo in /guides/webhooks: `/guides/webhok-retries`\n\nThe /api/v1 ones can be fixed with one redirect.",
      },
    },
    say(
      "The link check is running in the background. Keep chatting; it will show up under the bell in the sidebar when it finishes, in about half a minute.",
    ),
  ],
  followUps: ["What else can run in the background?"],
};

export const agentsFamily: ToolFamily = {
  id: "agents",
  label: "Agents",
  liveTools,
  scenarios: [
    ebike,
    todos,
    approval,
    options,
    questions,
    schedule,
    guardrail,
    handoff,
    artifact,
    agentCard,
    background,
  ],
};
