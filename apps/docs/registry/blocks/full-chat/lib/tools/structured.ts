import { tool } from "ai";
import { z } from "zod";
import type { Scenario, ToolFamily } from "./types";

const shown = async () => ({ shown: true });

const chartInput = z.object({
  label: z.string().describe("What is measured, e.g. 'Monthly signups'"),
  value: z.string().describe("The headline figure, e.g. '2,688 in November'"),
  delta: z.string().optional().describe("Change, e.g. '+11.3%'"),
  trend: z.enum(["up", "down", "flat"]).optional(),
  upIsGood: z.boolean().optional().describe("False when a rise is bad news"),
  variant: z.enum(["area", "line", "bars"]).optional(),
  points: z.array(z.number()).describe("The values in order, oldest first"),
});

const figuresInput = z.object({
  figures: z
    .array(
      z.object({
        label: z
          .string()
          .describe("Short lowercase unit, e.g. 'dollars raised'"),
        value: z.number(),
      }),
    )
    .describe("One to three headline numbers"),
});

const tableInput = z.object({
  caption: z.string().optional(),
  columns: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      type: z
        .enum(["text", "number", "currency", "percent", "date", "badge"])
        .optional(),
      currency: z.string().optional().describe("ISO code for currency columns"),
      unit: z.string().optional().describe("Unit for number columns"),
      align: z.enum(["start", "end"]).optional(),
    }),
  ),
  rows: z
    .array(z.record(z.string(), z.union([z.string(), z.number(), z.null()])))
    .describe(
      "One object per row, keyed by column key. Dates as YYYY-MM-DD, percents as 12 for 12%",
    ),
});

const comparisonInput = z.object({
  traitLabels: z
    .array(z.string())
    .describe("What each trait row is about, e.g. 'Battery'"),
  options: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      headline: z.string().describe("A few words on what it is"),
      traits: z
        .array(z.string().nullable())
        .describe(
          "One per trait label, as a short phrase; null when it lacks it",
        ),
    }),
  ),
  recommendedId: z.string(),
  reason: z.string().describe("One or two sentences on why"),
});

const timelineInput = z.object({
  events: z.array(
    z.object({
      time: z.string().describe("Short, e.g. '1969' or 'Jul 20'"),
      title: z.string(),
      detail: z.string().optional(),
      when: z.enum(["past", "now", "future"]),
    }),
  ),
});

const mathInput = z.object({
  label: z.string().optional(),
  steps: z.array(
    z.object({
      expression: z
        .string()
        .describe(
          "Plain text: ^2 or ^{n+1} for powers, _1 for subscripts, \\frac{a}{b} for fractions, Unicode for √ ± × ÷ −",
        ),
      note: z.string().optional().describe("What this step did"),
    }),
  ),
});

const diagramInput = z.object({
  title: z.string(),
  svg: z
    .string()
    .describe(
      "A complete self-contained <svg> with width, height and viewBox, under 600 wide; mid-grey (#80868f) lines and text read on light and dark",
    ),
});

const flowInput = z.object({
  nodes: z.array(
    z.object({
      id: z.string(),
      label: z.string().describe("One or two words"),
      column: z.number().int().describe("Left to right, from 0"),
      row: z.number().int().describe("Top to bottom, from 0"),
      state: z
        .enum(["done", "active", "pending"])
        .describe(
          "active highlights a step; pending is optional or not yet built",
        ),
    }),
  ),
  edges: z.array(z.object({ from: z.string(), to: z.string() })),
});

const specInput = z.object({
  title: z.string(),
  subtitle: z.string().optional(),
  rows: z.array(
    z.object({
      label: z.string().describe("Short, e.g. 'Frame'"),
      value: z.string(),
      emphasis: z.boolean().optional(),
    }),
  ),
});

const scoreInput = z.object({
  verdict: z.string().describe("Two or three words, e.g. 'Solid draft'"),
  outOf: z.number().describe("The top score, e.g. 10"),
  criteria: z.array(
    z.object({
      label: z.string(),
      score: z.number(),
      weight: z.number().describe("Relative weight, e.g. 3 for 30%"),
      note: z.string().optional(),
    }),
  ),
});

const activityInput = z.object({
  title: z.string(),
  total: z.string().describe("Summary, e.g. '212 days'"),
  start: z.string().describe("YYYY-MM-DD"),
  end: z.string().describe("YYYY-MM-DD"),
  days: z.array(z.object({ date: z.string(), count: z.number() })),
});

const toneInput = z.object({
  title: z.string().describe("e.g. 'A4 · 440 Hz'"),
  frequencies: z.array(z.number()).describe("Hz, one per note"),
  arrangement: z
    .enum(["together", "in turn"])
    .describe("A chord, or notes one after another"),
  seconds: z.number().describe("Length of each note, 1 to 6"),
});

const previewInput = z.object({
  title: z.string().describe("A file-like name, e.g. 'bakery-hero.html'"),
  html: z
    .string()
    .describe("A complete HTML page with inline CSS; scripts do not run"),
});

export type ChartInput = z.infer<typeof chartInput>;
export type FiguresInput = z.infer<typeof figuresInput>;
export type TableInput = z.infer<typeof tableInput>;
export type ComparisonInput = z.infer<typeof comparisonInput>;
export type TimelineInput = z.infer<typeof timelineInput>;
export type MathInput = z.infer<typeof mathInput>;
export type DiagramInput = z.infer<typeof diagramInput>;
export type FlowInput = z.infer<typeof flowInput>;
export type SpecInput = z.infer<typeof specInput>;
export type ScoreInput = z.infer<typeof scoreInput>;
export type ActivityInput = z.infer<typeof activityInput>;
export type ToneInput = z.infer<typeof toneInput>;
export type PreviewInput = z.infer<typeof previewInput>;

export interface ExportInput {
  workspace: string;
  format: "csv" | "json";
  estimatedSeconds: number;
}

export interface ExportResult {
  status: "success" | "partial" | "failed";
  summary: string;
  elapsedMs: number;
}

export interface WritingActivityResult extends ActivityInput {
  currentStreak: number;
  longestStreak: number;
  words: number;
}

/* A year of writing days, generated the same way every time. */
function writingYear(): WritingActivityResult {
  let seed = 20260101;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const days: { date: string; count: number }[] = [];
  const end = new Date(Date.UTC(2026, 10, 29));
  let current = 0;
  let longest = 0;
  let run = 0;
  let words = 0;
  for (
    let day = new Date(Date.UTC(2026, 0, 1));
    day <= end;
    day = new Date(day.getTime() + 86_400_000)
  ) {
    const daysLeft = Math.round((end.getTime() - day.getTime()) / 86_400_000);
    const weekend = day.getUTCDay() === 0 || day.getUTCDay() === 6;
    const wrote = daysLeft < 23 || random() < (weekend ? 0.45 : 0.72);
    const count = wrote ? 1 + Math.floor(random() * (weekend ? 3 : 5)) : 0;
    if (count > 0) {
      run += 1;
      words += 180 + count * 210 + Math.floor(random() * 120);
      days.push({ date: day.toISOString().slice(0, 10), count });
    } else {
      run = 0;
    }
    longest = Math.max(longest, run);
    current = run;
  }
  return {
    title: "Writing days, 2026",
    total: `${days.length} days`,
    start: "2026-01-01",
    end: "2026-11-29",
    days,
    currentStreak: current,
    longestStreak: longest,
    words,
  };
}

const WRITING = writingYear();

const BAKERY_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{font-family:Georgia,serif;background:#fbf6ef;color:#3b2a1e;min-height:100vh;display:flex;flex-direction:column}
nav{display:flex;justify-content:space-between;align-items:center;padding:18px 28px;font:14px system-ui,sans-serif}
nav b{font-family:Georgia,serif;font-size:18px}
nav span{display:flex;gap:18px;color:#7a5c45}
main{flex:1;display:flex;flex-direction:column;justify-content:center;gap:14px;padding:12px 28px 36px;max-width:560px}
small{font:600 12px system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#b0652d}
h1{font-size:40px;line-height:1.08;font-weight:normal}
p{font:16px/1.5 system-ui,sans-serif;color:#6b5240}
.row{display:flex;gap:10px;margin-top:6px;flex-wrap:wrap}
a{font:600 14px system-ui,sans-serif;padding:11px 18px;border-radius:999px;text-decoration:none}
.go{background:#3b2a1e;color:#fbf6ef}.alt{color:#3b2a1e;border:1px solid #d9c6b2}
</style></head><body>
<nav><b>Crumb &amp; Co.</b><span>Menu<i style="font-style:normal">Visit</i>Order</span></nav>
<main>
<small>Baked at 4 a.m. on Valencia Street</small>
<h1>Sourdough worth getting up early for.</h1>
<p>Naturally leavened loaves, laminated pastries and the cardamom buns people line up for. Out of the oven by 7, gone by noon.</p>
<div class="row"><a class="go" href="#">Order for pickup</a><a class="alt" href="#">See today's bake</a></div>
</main></body></html>`;

const TRIANGLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="200" viewBox="0 0 260 200" font-family="ui-sans-serif,system-ui,sans-serif" font-size="13">
<path d="M40 170 L220 170 L40 35 Z" fill="#3b82f6" fill-opacity="0.12" stroke="#3b82f6" stroke-width="2" stroke-linejoin="round"/>
<path d="M40 154 L56 154 L56 170" fill="none" stroke="#80868f" stroke-width="1.5"/>
<text x="130" y="190" text-anchor="middle" fill="#80868f">a = 12</text>
<text x="30" y="106" text-anchor="end" fill="#80868f">b = 9</text>
<text x="142" y="94" fill="#3b82f6" font-weight="600">c = ?</text>
</svg>`;

const scenarios: readonly Scenario[] = [
  {
    id: "chart-monthly-signups",
    title: "Chart monthly signups",
    prompt:
      "Chart our monthly signups this year: Jan 1,240, Feb 1,315, Mar 1,502, Apr 1,468, May 1,690, Jun 1,822, Jul 1,754, Aug 2,010, Sep 2,236, Oct 2,415, Nov 2,688.",
    command: "chart",
    steps: [
      {
        kind: "think",
        title: "Reading the numbers",
        body: "Eleven months, January to November. November is the latest at 2,688, up from 2,415 in October.",
      },
      {
        kind: "think",
        title: "Working out the change",
        body: "2,688 / 2,415 is about 1.113, so +11.3% month over month. An area chart shows the climb best.",
      },
      {
        kind: "tool",
        tool: "show_chart",
        input: {
          label: "Monthly signups, 2026",
          value: "2,688 in November",
          delta: "+11.3%",
          trend: "up",
          variant: "area",
          points: [
            1240, 1315, 1502, 1468, 1690, 1822, 1754, 2010, 2236, 2415, 2688,
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "Signups more than doubled this year, from 1,240 in January to 2,688 in November.\n\n• November is up 11.3% on October, the biggest jump since August.\n• The only dips were April and July, both small.\n• At this pace you'd pass 2,900 in December.",
      },
    ],
    followUps: ["Show it as bars instead", "What was our total for the year?"],
  },
  {
    id: "fundraiser-total",
    title: "Add up the fundraiser",
    prompt:
      "Add up our school fundraiser: bake sale $1,284, raffle $2,350, silent auction $6,915, online donations $3,120. 412 people took part.",
    command: "ticker",
    steps: [
      {
        kind: "think",
        title: "Adding it up",
        body: "1,284 + 2,350 + 6,915 + 3,120 = 13,669 dollars, from 412 people.",
      },
      {
        kind: "tool",
        tool: "show_figures",
        input: {
          figures: [
            { label: "dollars raised", value: 13669 },
            { label: "people took part", value: 412 },
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "You raised $13,669 in total, about $33 for every person who took part.\n\n• The silent auction brought in half of it, $6,915.\n• Online donations came second at $3,120.",
      },
    ],
    followUps: [
      "Chart where the money came from",
      "Write a thank-you note to parents",
    ],
  },
  {
    id: "expenses-table",
    title: "Put expenses in a table",
    prompt:
      "Put these Lisbon trip expenses in a table: Mar 3 flights €412.80, Mar 3 Airbnb in Alfama €684.00, Mar 4 dinner at Taberna da Rua das Flores €58.40, Mar 5 tram 28 day pass €10.30, Mar 5 Pastéis de Belém €12.60, Mar 6 train to Sintra €4.60, Mar 6 Pena Palace tickets €40.00.",
    command: "table",
    steps: [
      {
        kind: "think",
        title: "Sorting into columns",
        body: "Date, what it was, a category, and the amount in euros. Seven rows, all March 2026.",
      },
      {
        kind: "tool",
        tool: "show_table",
        input: {
          caption: "Lisbon trip, March 2026",
          columns: [
            { key: "date", label: "Date", type: "date" },
            { key: "item", label: "Item", type: "text" },
            { key: "category", label: "Category", type: "badge" },
            {
              key: "amount",
              label: "Amount",
              type: "currency",
              currency: "EUR",
            },
          ],
          rows: [
            {
              date: "2026-03-03",
              item: "Flights",
              category: "Travel",
              amount: 412.8,
            },
            {
              date: "2026-03-03",
              item: "Airbnb in Alfama",
              category: "Stay",
              amount: 684,
            },
            {
              date: "2026-03-04",
              item: "Taberna da Rua das Flores",
              category: "Food",
              amount: 58.4,
            },
            {
              date: "2026-03-05",
              item: "Tram 28 day pass",
              category: "Travel",
              amount: 10.3,
            },
            {
              date: "2026-03-05",
              item: "Pastéis de Belém",
              category: "Food",
              amount: 12.6,
            },
            {
              date: "2026-03-06",
              item: "Train to Sintra",
              category: "Travel",
              amount: 4.6,
            },
            {
              date: "2026-03-06",
              item: "Pena Palace tickets",
              category: "Sights",
              amount: 40,
            },
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "That comes to €1,222.70 for the trip.\n\n• Stay: €684.00, more than half\n• Travel: €427.70\n• Food: €71.00\n• Sights: €40.00\n\nClick a column header to sort.",
      },
    ],
    followUps: ["Split it between the two of us", "Chart spending by category"],
  },
  {
    id: "compare-laptops",
    title: "Compare three laptops",
    prompt:
      "Compare these three laptops for me: MacBook Air 13 (M4), Dell XPS 13, and Framework Laptop 13. I mostly write and travel.",
    command: "comparison",
    steps: [
      {
        kind: "think",
        title: "Picking what matters",
        body: "For writing and travel: battery, weight, ports, how easy it is to repair, and price.",
      },
      {
        kind: "think",
        title: "Choosing one",
        body: "The Air has the longest real-world battery and no fan, which suits long days away from a desk.",
      },
      {
        kind: "tool",
        tool: "show_comparison",
        input: {
          traitLabels: ["Battery", "Weight", "Ports", "Repairable", "Price"],
          options: [
            {
              id: "air",
              name: "Air 13",
              headline: "Apple M4",
              traits: ["18 h", "1.24 kg", "3 ports", null, "$999"],
            },
            {
              id: "xps",
              name: "XPS 13",
              headline: "Dell, Intel",
              traits: ["20 h", "1.19 kg", "2 ports", null, "$1,399"],
            },
            {
              id: "framework",
              name: "Framework",
              headline: "Modular",
              traits: ["10 h", "1.3 kg", "4 ports", "Repairable", "$899"],
            },
          ],
          recommendedId: "air",
          reason:
            "For writing on the move, the MacBook Air gives you all-day battery, a silent fanless design and a good keyboard at the lowest price of the two premium options.",
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "I'd pick the MacBook Air for how you work.\n\n• The XPS 13 is a touch lighter but costs $400 more and has only two ports.\n• The Framework is the one to get if you want to repair and upgrade it for years, at the cost of battery life.",
      },
    ],
    followUps: ["What if I need Windows?", "Show the Air's full specs"],
  },
  {
    id: "bike-spec-sheet",
    title: "Make a spec sheet",
    prompt:
      "Make a spec sheet for the bike I'm selling: 2021 Trek Domane SL 5, 56 cm, OCLV 500 carbon frame, Shimano 105 R7000 2×11, hydraulic disc brakes, Bontrager Paradigm wheels, 32 mm tires, about 8.9 kg, ridden around 3,200 km. Asking $1,850.",
    command: "spec",
    steps: [
      {
        kind: "think",
        title: "Ordering the details",
        body: "Buyers look at size and frame first, then groupset and brakes, then condition and price. Price and size get emphasis.",
      },
      {
        kind: "tool",
        tool: "show_spec_sheet",
        input: {
          title: "Trek Domane SL 5",
          subtitle: "2021 · endurance road bike",
          rows: [
            { label: "Size", value: "56 cm", emphasis: true },
            { label: "Frame", value: "OCLV 500 carbon" },
            { label: "Groupset", value: "Shimano 105 R7000, 2×11" },
            { label: "Brakes", value: "Hydraulic disc" },
            { label: "Wheels", value: "Bontrager Paradigm" },
            { label: "Tires", value: "32 mm" },
            { label: "Weight", value: "About 8.9 kg" },
            { label: "Distance", value: "About 3,200 km" },
            { label: "Price", value: "$1,850", emphasis: true },
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "Here's the sheet, ready to screenshot for your listing. 3,200 km is light use for a 2021 bike, so it's worth saying the drivetrain has plenty of life left.",
      },
    ],
    followUps: ["Write the listing text too", "Is $1,850 a fair price?"],
  },
  {
    id: "apollo-timeline",
    title: "Show the Apollo program on a timeline",
    prompt: "Show the history of the Apollo program on a timeline.",
    command: "timeline",
    steps: [
      {
        kind: "think",
        title: "Choosing the milestones",
        body: "From Kennedy's 1961 speech to the last landing in 1972: the Apollo 1 fire, Apollo 8, Apollo 11, Apollo 13 and Apollo 17.",
      },
      {
        kind: "tool",
        tool: "show_timeline",
        input: {
          events: [
            {
              time: "1961",
              title: "Kennedy sets the goal",
              detail:
                "Asks Congress to land a man on the Moon before the decade is out.",
              when: "past",
            },
            {
              time: "1967",
              title: "Apollo 1 fire",
              detail:
                "Grissom, White and Chaffee die in a cabin fire during a launch rehearsal.",
              when: "past",
            },
            {
              time: "1968",
              title: "Apollo 8 orbits the Moon",
              detail:
                "The first crew to leave Earth orbit; they photograph Earthrise.",
              when: "past",
            },
            {
              time: "1969",
              title: "Apollo 11 lands",
              detail:
                "Armstrong and Aldrin walk on the Sea of Tranquility on July 20.",
              when: "past",
            },
            {
              time: "1970",
              title: "Apollo 13 turns back",
              detail:
                "An oxygen tank explodes; the crew loops the Moon and returns safely.",
              when: "past",
            },
            {
              time: "1972",
              title: "Apollo 17, the last landing",
              detail:
                "Cernan and Schmitt spend three days in the Taurus–Littrow valley.",
              when: "past",
            },
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "Apollo went from a promise to six Moon landings in eleven years. Twelve people walked on the Moon, all between July 1969 and December 1972.",
      },
    ],
    followUps: ["Tell me more about Apollo 13", "Why did the program end?"],
  },
  {
    id: "solve-quadratic",
    title: "Solve an equation step by step",
    prompt: "Solve 2x² − 7x + 3 = 0 step by step.",
    command: "math",
    steps: [
      {
        kind: "think",
        title: "Picking a method",
        body: "a = 2, b = −7, c = 3. The quadratic formula works every time, and the discriminant 49 − 24 = 25 is a perfect square.",
      },
      {
        kind: "tool",
        tool: "show_math",
        input: {
          label: "Quadratic formula",
          steps: [
            { expression: "2x^2 − 7x + 3 = 0", note: "a = 2, b = −7, c = 3" },
            {
              expression: "x = \\frac{7 ± √(49 − 24)}{4}",
              note: "x = (−b ± √(b² − 4ac)) / 2a",
            },
            { expression: "x = \\frac{7 ± 5}{4}", note: "√25 = 5" },
            {
              expression: "x = 3   or   x = \\frac{1}{2}",
              note: "12 / 4 and 2 / 4",
            },
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "The two solutions are x = 3 and x = 1/2.\n\nYou can check by factoring: (2x − 1)(x − 3) = 0 gives the same roots.",
      },
    ],
    followUps: ["Solve it by factoring instead", "Graph the parabola"],
  },
  {
    id: "triangle-diagram",
    title: "Draw and solve a triangle",
    prompt:
      "A right triangle has legs of 9 and 12. Draw it and work out the hypotenuse.",
    command: "diagram",
    steps: [
      {
        kind: "think",
        title: "Sketching it",
        body: "Right angle at the bottom left, the longer leg along the bottom, the hypotenuse unknown.",
      },
      {
        kind: "think",
        title: "Using Pythagoras",
        body: "c² = 9² + 12² = 81 + 144 = 225, so c = 15. It's a 3-4-5 triangle scaled by 3.",
      },
      {
        kind: "tool",
        tool: "show_diagram",
        input: { title: "Right triangle, legs 9 and 12", svg: TRIANGLE_SVG },
        output: { shown: true },
      },
      {
        kind: "tool",
        tool: "show_math",
        input: {
          label: "Pythagorean theorem",
          steps: [
            { expression: "c^2 = a^2 + b^2" },
            {
              expression: "c^2 = 12^2 + 9^2 = 144 + 81",
              note: "square both legs",
            },
            { expression: "c^2 = 225" },
            { expression: "c = 15", note: "√225" },
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "The hypotenuse is 15. Your triangle is the classic 3-4-5 triangle, scaled up three times.",
      },
    ],
    followUps: ["What are its angles?", "Find the area too"],
  },
  {
    id: "checkout-flow",
    title: "Draw the checkout flow",
    prompt:
      "Draw our checkout flow: cart, then sign in or continue as guest, shipping, payment, 3-D Secure when the bank asks for it, then the confirmation page. Highlight payment, that's where we lose people.",
    command: "flow",
    steps: [
      {
        kind: "think",
        title: "Laying out the steps",
        body: "Two branches: sign in or guest after the cart, and an optional 3-D Secure check after payment. Payment is the step to highlight.",
      },
      {
        kind: "tool",
        tool: "show_flow",
        input: {
          nodes: [
            { id: "cart", label: "Cart", column: 0, row: 1, state: "done" },
            {
              id: "signin",
              label: "Sign in",
              column: 1,
              row: 0,
              state: "done",
            },
            { id: "guest", label: "Guest", column: 1, row: 2, state: "done" },
            {
              id: "shipping",
              label: "Shipping",
              column: 2,
              row: 1,
              state: "done",
            },
            {
              id: "payment",
              label: "Payment",
              column: 3,
              row: 1,
              state: "active",
            },
            {
              id: "3ds",
              label: "3DS check",
              column: 4,
              row: 0,
              state: "pending",
            },
            {
              id: "confirm",
              label: "Confirmed",
              column: 5,
              row: 1,
              state: "done",
            },
          ],
          edges: [
            { from: "cart", to: "signin" },
            { from: "cart", to: "guest" },
            { from: "signin", to: "shipping" },
            { from: "guest", to: "shipping" },
            { from: "shipping", to: "payment" },
            { from: "payment", to: "3ds" },
            { from: "payment", to: "confirm" },
            { from: "3ds", to: "confirm" },
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "Here's the flow, with payment highlighted and the 3-D Secure check drawn as the optional step.\n\n• Payment is often where people stop when the total first includes shipping and tax. Showing it on the cart page helps.\n• 3-D Secure adds a bank screen that can time out on mobile; it's worth tracking drop-off there separately.",
      },
    ],
    followUps: [
      "How do I measure drop-off at each step?",
      "Suggest a shorter flow",
    ],
  },
  {
    id: "score-essay",
    title: "Score my essay against the rubric",
    prompt:
      'Score my essay against the rubric (thesis 30%, evidence 30%, structure 20%, style 20%, out of 10): "Cities should tear down urban highways. When Seoul removed the Cheonggyecheon overpass in 2005, traffic did not collapse; drivers adapted and the restored stream became one of the city\'s busiest public spaces. Highways split neighbourhoods and fill them with noise. Removing them gives that land back to the people who live there."',
    command: "score",
    steps: [
      {
        kind: "think",
        title: "Reading against the rubric",
        body: "The thesis is clear and stated first. Evidence is one strong case study, Seoul, but only one. Structure is tight for its length. Style is plain and confident.",
      },
      {
        kind: "think",
        title: "Weighting the scores",
        body: "8.5×3 + 6.5×3 + 7.5×2 + 8×2 = 76, over a weight of 10, gives 7.6.",
      },
      {
        kind: "tool",
        tool: "show_score",
        input: {
          verdict: "Solid draft",
          outOf: 10,
          criteria: [
            {
              label: "Thesis",
              score: 8.5,
              weight: 3,
              note: "Stated in the first sentence and easy to argue with.",
            },
            {
              label: "Evidence",
              score: 6.5,
              weight: 3,
              note: "Seoul is a strong example, but it's the only one.",
            },
            {
              label: "Structure",
              score: 7.5,
              weight: 2,
              note: "Claim, case, reason, conclusion; the reasons need their own paragraph.",
            },
            {
              label: "Style",
              score: 8,
              weight: 2,
              note: "Plain and confident, with no filler.",
            },
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "7.6 out of 10. The thesis is the strongest part; evidence is what holds it back.\n\n• Add a second case, like San Francisco's Embarcadero Freeway or Rochester's Inner Loop.\n• Give the noise and land-use point a number, such as how many acres a removal freed up.",
      },
    ],
    followUps: [
      "Rewrite the second half with more evidence",
      "What would make it a 9?",
    ],
  },
  {
    id: "writing-streak",
    title: "Show my writing streak this year",
    prompt: "Show my writing streak this year.",
    command: "activity",
    steps: [
      {
        kind: "think",
        title: "Fetching the log",
        body: "Pull every day you wrote in 2026 from your writing log, then count the streaks.",
      },
      {
        kind: "tool",
        tool: "get_writing_activity",
        input: { year: 2026 },
        output: WRITING,
        runMs: 1200,
      },
      {
        kind: "tool",
        tool: "show_figures",
        input: {
          figures: [
            { label: "day streak now", value: WRITING.currentStreak },
            { label: "words this year", value: WRITING.words },
          ],
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: `You've written on ${WRITING.days.length} days this year, and you're on a ${WRITING.currentStreak}-day streak right now.\n\n• Weekdays are your strong days; weekends are where the gaps are.\n• ${
          WRITING.currentStreak >= WRITING.longestStreak
            ? "This is already your longest streak of the year."
            : `Your best this year is ${WRITING.longestStreak} days, ${WRITING.longestStreak - WRITING.currentStreak} more to beat it.`
        }`,
      },
    ],
    followUps: ["Remind me to write every evening", "Which month was my best?"],
  },
  {
    id: "tuning-note",
    title: "Play a tuning note",
    prompt: "Play me an A 440 so I can tune my violin.",
    command: "audio",
    steps: [
      {
        kind: "think",
        title: "Making the note",
        body: "Concert A is 440 Hz. Four seconds gives enough time to bow the A string against it.",
      },
      {
        kind: "tool",
        tool: "play_tone",
        input: {
          title: "A4 · 440 Hz",
          frequencies: [440],
          arrangement: "together",
          seconds: 4,
        },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "Here's concert A. Tune your A string to it first, then tune the others in fifths from there: D and E against A, then G against D.",
      },
    ],
    followUps: ["Play the other three strings", "Play a D major chord"],
  },
  {
    id: "bakery-hero",
    title: "Mock up a landing page",
    prompt:
      "Mock up a landing page hero for my bakery, Crumb & Co. on Valencia Street. We're known for sourdough and cardamom buns.",
    command: "preview",
    steps: [
      {
        kind: "think",
        title: "Setting the tone",
        body: "Warm paper colours and a serif headline for a neighbourhood bakery. Lead with the sourdough, mention the buns, and give one clear action: order for pickup.",
      },
      {
        kind: "tool",
        tool: "preview_html",
        input: { title: "crumb-and-co-hero.html", html: BAKERY_HTML },
        output: { shown: true },
      },
      {
        kind: "say",
        text: "Here's a first pass at the hero.\n\n• The headline sells the sourdough; the cardamom buns go in the line under it.\n• \"Order for pickup\" is the main button, with today's bake as the second.\n\nOpen it in a new tab to see it full size.",
      },
    ],
    followUps: ["Try a darker colour scheme", "Add an opening hours section"],
  },
  {
    id: "export-workspace",
    title: "Export my workspace",
    prompt: "Export everything in our Northwind Studio workspace to CSV.",
    command: "job",
    steps: [
      {
        kind: "think",
        title: "Starting the export",
        body: "The whole workspace, every table, as CSV files zipped together. It takes a little while for a workspace this size.",
      },
      {
        kind: "tool",
        tool: "export_workspace",
        input: {
          workspace: "Northwind Studio",
          format: "csv",
          estimatedSeconds: 10,
        },
        output: {
          status: "success",
          summary:
            "2,914 records in 6 tables, zipped to northwind-studio-2026-11-29.zip (18.4 MB).",
          elapsedMs: 10_400,
        },
        runMs: 10_400,
      },
      {
        kind: "say",
        text: "The export is done: 2,914 records across 6 tables, in `northwind-studio-2026-11-29.zip`.\n\n• Each table is its own CSV, named after the table.\n• Attachments aren't included; those export separately.",
      },
    ],
    followUps: ["Export it as JSON too", "Schedule this every Monday"],
  },
];

export const structuredFamily: ToolFamily = {
  id: "structured",
  label: "Structured output",
  liveTools: {
    show_chart: tool({
      description:
        "Show a series of numbers from the conversation as a small chart with a headline figure.",
      inputSchema: chartInput,
      execute: shown,
    }),
    show_figures: tool({
      description:
        "Show one to three headline numbers (a total, a count) that count up, for a short KPI answer.",
      inputSchema: figuresInput,
      execute: shown,
    }),
    show_table: tool({
      description:
        "Show rows of data from the conversation as a sortable table.",
      inputSchema: tableInput,
      execute: shown,
    }),
    show_comparison: tool({
      description:
        "Compare two to four options side by side on the same traits and recommend one.",
      inputSchema: comparisonInput,
      execute: shown,
    }),
    show_timeline: tool({
      description: "Show events in order on a timeline.",
      inputSchema: timelineInput,
      execute: shown,
    }),
    show_math: tool({
      description: "Show math worked step by step, one expression per step.",
      inputSchema: mathInput,
      execute: shown,
    }),
    show_diagram: tool({
      description:
        "Draw a simple figure (geometry, a sketch, a labelled shape) as SVG in a zoomable frame. For steps and flows use show_flow.",
      inputSchema: diagramInput,
      execute: shown,
    }),
    show_flow: tool({
      description:
        "Draw a process or flow as boxes on a grid joined by arrows, left to right.",
      inputSchema: flowInput,
      execute: shown,
    }),
    show_spec_sheet: tool({
      description:
        "Show the specifications of one thing as label and value rows.",
      inputSchema: specInput,
      execute: shown,
    }),
    show_score: tool({
      description:
        "Score something against weighted criteria (a rubric) and show the breakdown.",
      inputSchema: scoreInput,
      execute: shown,
    }),
    show_activity: tool({
      description:
        "Show daily counts the person gave as a year-style activity grid.",
      inputSchema: activityInput,
      execute: shown,
    }),
    play_tone: tool({
      description:
        "Play pure tones in the browser: a tuning note, a chord, or notes in turn.",
      inputSchema: toneInput,
      execute: shown,
    }),
    preview_html: tool({
      description:
        "Show a small HTML page you wrote (a mockup, a layout) in a sandboxed preview frame.",
      inputSchema: previewInput,
      execute: shown,
    }),
  },
  scenarios,
};
