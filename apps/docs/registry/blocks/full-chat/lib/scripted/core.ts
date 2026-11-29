import type { Scenario, ScriptStep } from "../tools/types";

/* Plain conversation: replies that think, then write, with no tools. */

const HEAT_PUMP = `A heat pump moves heat instead of making it. In winter it pulls warmth out of the outside air, even cold air, and carries it indoors. In summer it runs the other way and carries heat out.

It does this with a fluid that boils at a very low temperature. The fluid soaks up heat outside, a compressor squeezes it so it gets hotter, and indoors it gives that heat away and turns back into a liquid.

Your fridge works the same way: it moves heat from inside the box to the coils on the back. A heat pump is a fridge for your whole house.

• It uses electricity only to move heat, so it can deliver three to four times the energy it uses.
• It heats and cools with the same unit.
• It works best in a well-insulated home.`;

const STORY = `Mara had kept the light on Gull Rock for eleven years, and in all that time no ship had needed it.

Every evening she climbed the ninety-one steps, wound the clockwork, and wiped the salt from the great glass lens. Every morning she wrote one line in the log: "Light kept. Sea quiet." The supply boat came on the first of each month, and the boatman never stayed for tea.

Then one night in October the fog came in so thick she could not see her own hand on the rail. The lamp turned and turned, throwing its beam into a wall of white. Near midnight she heard it: a bell, faint and slow, somewhere out past the reef.

She did not think. She rang the fog bell back, three strokes and a pause, the old signal for "rocks here," and kept ringing until her arms burned. The other bell answered, moved away, and was gone.

In the morning the fog lifted on an empty sea. Mara opened the log, looked at the line she had written every day for eleven years, and wrote a new one: "Light kept. Someone came home."`;

const PACKING = `Here's a light list for two days on the trail:

• Pack: 30 to 40 liters, with a rain cover
• Shelter: tent or bivy, sleeping bag rated 5° below the forecast low, sleeping pad
• Clothes: wicking base layer, fleece, rain shell, warm hat, spare socks
• Water: two liters of capacity plus a filter
• Food: two dinners, two breakfasts, snacks for every two hours
• Kitchen: small stove, one pot, lighter, spork
• Safety: map, headlamp, first-aid kit, sun cream, whistle

Leave the cotton at home; it stays wet once it gets wet.`;

export const CORE_SCENARIOS: readonly Scenario[] = [
  {
    id: "explain-heat-pump",
    title: "Explain a heat pump",
    prompt: "Explain how a heat pump works, in plain words.",
    steps: [
      {
        kind: "think",
        title: "Finding the core idea",
        body: "A heat pump moves heat rather than making it, so the explanation should start there.",
      },
      {
        kind: "think",
        title: "Choosing an everyday comparison",
        body: "A fridge works the same way in reverse, which most people already know.",
      },
      { kind: "say", text: HEAT_PUMP },
    ],
    followUps: [
      "Is a heat pump worth it in a cold climate?",
      "How much does one cost to run?",
    ],
  },
  {
    id: "short-story",
    title: "Write a short story",
    prompt: "Write a short story about a lighthouse keeper.",
    command: "story",
    steps: [
      {
        kind: "think",
        title: "Picking a turn",
        body: "A keeper whose light has never been needed, until one night it is.",
      },
      {
        kind: "think",
        title: "Keeping it short",
        body: "Five paragraphs, ending on a changed line in the log.",
      },
      { kind: "say", text: STORY },
    ],
    followUps: ["Tell it from the ship's side", "Make it a poem"],
  },
  {
    id: "packing-list",
    title: "Pack for a hike",
    prompt: "Give me a packing list for a weekend hike.",
    steps: [
      {
        kind: "think",
        title: "Sorting by system",
        body: "Group the list by what each thing is for, so nothing gets missed.",
      },
      { kind: "say", text: PACKING },
    ],
    followUps: ["What if it rains the whole time?", "Make it ultralight"],
  },
  {
    id: "greeting",
    title: "Say hello",
    prompt: "Hi!",
    match: /^(hi|hello|hey)\b[!. ]*$/i,
    steps: [
      {
        kind: "say",
        text: "Hi! I can explain things, write, plan, search, crunch numbers into charts and tables, and work through tasks step by step. What are you working on?",
      },
    ],
    followUps: [
      "Explain how a heat pump works, in plain words.",
      "Give me a packing list for a weekend hike.",
    ],
  },
];

/** The rest of a stopped reply: a new paragraph starts clean, a broken sentence gets an ellipsis. */
export function continueSteps(
  stopped: string,
  scenarios: readonly Scenario[],
): readonly ScriptStep[] {
  const whole = scenarios
    .flatMap((scenario) => scenario.steps)
    .flatMap((step) => (step.kind === "say" ? [step.text] : []))
    .find((text) => stopped && text.startsWith(stopped));
  if (!whole || whole.length === stopped.length) {
    return [
      {
        kind: "say",
        text: "That reply was already complete. What would you like next?",
      },
    ];
  }
  const rest = whole.slice(stopped.length);
  return [
    {
      kind: "think",
      title: "Picking up the thread",
      body: "The last reply was stopped partway, so carry on from where it ended.",
    },
    {
      kind: "say",
      text: /^\s*\n/.test(rest) ? rest.trimStart() : `…${rest.trimStart()}`,
    },
  ];
}

export function fallbackSteps(request: string) {
  const short = request.length > 80 ? `${request.slice(0, 77)}…` : request;
  return {
    steps: [
      {
        kind: "think",
        title: "Reading the request",
        body: short
          ? `The message asks: “${short}”.`
          : "The message has files but no question.",
      },
      {
        kind: "think",
        title: "Matching it to what I can do",
        body: "Point to the kinds of work I handle best, with a few to start from.",
      },
      {
        kind: "say",
        text: `I'd like to help with that. Here's the kind of work I'm best at:

• Explaining, writing and planning, step by step
• Searching the web and reading documents, with sources
• Turning numbers into charts, tables and comparisons
• Running code, reviewing changes and working through tasks

Type / to see everything I can do, or pick one of these.`,
      },
    ] satisfies ScriptStep[],
    followUps: [
      "Explain how a heat pump works, in plain words.",
      "Write a short story about a lighthouse keeper.",
    ],
  };
}
