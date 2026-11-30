import type { Scenario, ScriptStep } from "../tools/types";

/* Plain conversation: what the scripted model says when a message doesn't call a tool. */

export const CORE_SCENARIOS: readonly Scenario[] = [
  {
    id: "greeting",
    title: "Say hello",
    prompt: "Hi!",
    match: /^(hi|hello|hey)\b[!. ]*$/i,
    steps: [
      {
        kind: "say",
        text: "Hi! I work with the tools you make. Type / to pick one, or make a new one on the Tools page.",
      },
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

/** A message that names no tool: point to the ones there are, and to making one. */
export function fallbackSteps(request: string, tools: readonly string[]) {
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
        title: "Looking for a tool",
        body:
          tools.length > 0
            ? "None of the tools fits this, so name the ones there are."
            : "There are no tools yet, so say how to make one.",
      },
      {
        kind: "say",
        text:
          tools.length > 0
            ? `I don't have a tool for that yet. These are the ones I can use:

${tools.map((name) => `• \`${name}\``).join("\n")}

Type / to pick one, or make a new tool on the Tools page.`
            : "I don't have any tools yet. Make one on the Tools page, and I can call it from here.",
      },
    ] satisfies ScriptStep[],
    followUps: tools.slice(0, 2).map((name) => `Use ${name}.`),
  };
}
