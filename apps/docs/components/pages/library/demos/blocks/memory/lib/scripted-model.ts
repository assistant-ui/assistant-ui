import {
  createUIMessageStream,
  type UIMessage,
  type UIMessageStreamWriter,
} from "ai";

/*
 * The scripted model: the route answers with it when it has no key to use.
 * It makes the same save_memory and forget_memory calls a real model would,
 * so the memory really changes, and answers from a few set replies that read
 * what is saved.
 */

type Memory = { id: string; text: string };
type Fact = { text: string; replaces?: string };
type ToolRun = "save_memory" | "forget_memory";

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function scriptedReply(messages: UIMessage[], system = "") {
  return createUIMessageStream({
    execute: async ({ writer }) => {
      const last = messages.at(-1);
      const asked = textOf(messages.findLast((m) => m.role === "user"));
      const mentioned = [...asked.matchAll(MEMORY_DIRECTIVE)].map(
        ([, , id]) => id!,
      );
      const request = asked.replace(MEMORY_DIRECTIVE, "@$1");
      const memories = memoriesIn(system, last);

      writer.write({ type: "start" });
      writer.write({ type: "start-step" });

      if (last?.role === "assistant") {
        await say(writer, answer(request, memories, toolsRunIn(last)));
      } else {
        const forget = forgetIds(request, memories, mentioned);
        const facts = forget ? [] : factsIn(request, memories);
        if (forget) callTool(writer, "forget_memory", { ids: forget });
        else if (facts.length > 0)
          callTool(writer, "save_memory", { memories: facts });
        else await say(writer, answer(request, memories, []));
      }

      writer.write({ type: "finish-step" });
      writer.write({ type: "finish" });
    },
  });
}

/* Reading the request -------------------------------------------------- */

/** A memory picked from the @ list in the message box. */
const MEMORY_DIRECTIVE = /:memory\[([^\]]*)\]\{name=([^}]+)\}/g;

function textOf(message: UIMessage | undefined) {
  return (message?.parts ?? [])
    .map((part) => (part.type === "text" ? part.text : ""))
    .join(" ")
    .trim();
}

function toolParts(message: UIMessage) {
  return message.parts.flatMap((part) => {
    const name =
      part.type === "dynamic-tool"
        ? part.toolName
        : part.type.startsWith("tool-")
          ? part.type.slice(5)
          : null;
    return name && "output" in part ? [{ name, output: part.output }] : [];
  });
}

function toolsRunIn(message: UIMessage): ToolRun[] {
  return toolParts(message)
    .map((part) => part.name)
    .filter(
      (name): name is ToolRun =>
        name === "save_memory" || name === "forget_memory",
    );
}

/** The saved memories the page sent, with the tool calls just run applied. */
function memoriesIn(system: string, last: UIMessage | undefined): Memory[] {
  const memories = new Map<string, string>();
  for (const [, id, text] of system.matchAll(/^- (\S+): (.+)$/gm))
    memories.set(id!, text!);
  if (last?.role === "assistant") {
    for (const { output } of toolParts(last)) {
      const result = output as {
        saved?: Memory[];
        forgotten?: Memory[];
      } | null;
      for (const memory of result?.saved ?? [])
        memories.set(memory.id, memory.text);
      for (const memory of result?.forgotten ?? []) memories.delete(memory.id);
    }
  }
  return [...memories].map(([id, text]) => ({ id, text }));
}

/* Facts ---------------------------------------------------------------- */

const KEYS: readonly { key: string; saved: RegExp }[] = [
  { key: "name", saved: /^Goes by /i },
  { key: "diet", saved: /^Is (vegetarian|vegan|pescatarian)\b/i },
  { key: "units", saved: /units$/i },
  { key: "length", saved: /answers$/i },
];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function thirdPersonVerb(verb: string) {
  if (/(s|sh|ch|x|o)$/i.test(verb)) return `${verb}es`;
  if (/[^aeiou]y$/i.test(verb)) return `${verb.slice(0, -1)}ies`;
  return `${verb}s`;
}

/** "I cook for my partner and me" becomes "Cooks for their partner and them". */
function thirdPerson(clause: string) {
  return capital(
    clause
      .replace(/^I'm\b|^I am\b/i, "is")
      .replace(/^I've\b|^I have\b/i, "has")
      .replace(/^I don't\b|^I do not\b/i, "doesn't")
      .replace(/^I can\b/i, "can")
      .replace(/^I (\w+)/i, (_, verb: string) => thirdPersonVerb(verb))
      .replace(/^my\b/i, "their")
      .replace(/\bmy\b/gi, "their")
      .replace(/\bmyself\b/gi, "themself")
      .replace(/\btheir (\w+) and me\b/gi, "themselves and their $1")
      .replace(/\bme and their (\w+)\b/gi, "themselves and their $1")
      .replace(/\bme\b/gi, "them")
      .replace(/\bI'm\b/g, "they're")
      .replace(/\bI\b/g, "they"),
  );
}

function toFact(clause: string): { key?: string; text: string } | null {
  const name = clause.match(/\b(?:call me|my name is)\s+([A-Za-z][\w-]*)/i);
  if (name) return { key: "name", text: `Goes by ${capital(name[1]!)}` };
  if (/\b(short|brief|concise)\b/i.test(clause))
    return { key: "length", text: "Prefers short answers" };
  if (/\b(detailed|in depth|long)\b/i.test(clause) && /answer/i.test(clause))
    return { key: "length", text: "Prefers detailed answers" };
  if (/\bmetric\b/i.test(clause))
    return { key: "units", text: "Uses metric units" };
  if (/\bimperial\b/i.test(clause))
    return { key: "units", text: "Uses imperial units" };
  const diet = clause.match(
    /^I(?:'m| am)\s+(?:a\s+)?(vegetarian|vegan|pescatarian)/i,
  );
  if (diet) return { key: "diet", text: `Is ${diet[1]!.toLowerCase()}` };
  if (/^(I|I'm|I've|my)\b/i.test(clause)) return { text: thirdPerson(clause) };
  return null;
}

function factsIn(request: string, memories: readonly Memory[]): Fact[] {
  const facts: Fact[] = [];
  const sentences = request
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence && !sentence.endsWith("?"));
  for (const sentence of sentences) {
    const clauses = sentence
      .replace(/[.!]+$/, "")
      .split(/,?\s+and\s+(?=I\b|I'm\b|my\b|always\b)|,\s*(?=and\b|always\b)/i);
    for (const raw of clauses) {
      const fact = toFact(raw.replace(/^and\s+/i, "").trim());
      if (!fact) continue;
      const text = fact.text.toLowerCase();
      if (memories.some((memory) => memory.text.toLowerCase() === text))
        continue;
      if (facts.some((entry) => entry.text.toLowerCase() === text)) continue;
      const replaces = fact.key
        ? memories.find((memory) =>
            KEYS.find((entry) => entry.key === fact.key)?.saved.test(
              memory.text,
            ),
          )
        : undefined;
      facts.push(
        replaces
          ? { text: fact.text, replaces: replaces.id }
          : { text: fact.text },
      );
    }
  }
  return facts;
}

const words = (text: string) =>
  new Set(text.toLowerCase().match(/[a-z]{4,}/g) ?? []);

function forgetIds(
  request: string,
  memories: readonly Memory[],
  mentioned: readonly string[],
) {
  const asked = request.match(/\bforget\b(.*)/i);
  if (!asked || memories.length === 0) return null;
  const picked = memories.filter((memory) => mentioned.includes(memory.id));
  if (picked.length > 0) return picked.map((memory) => memory.id);
  if (/\b(everything|all)\b/i.test(asked[1]!))
    return memories.map((memory) => memory.id);
  const target = asked[1]!
    .replace(/^\s*(that|about|the fact that)\s+/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
  const wanted = words(toFact(target)?.text ?? target);
  const ids = memories
    .filter((memory) => [...words(memory.text)].some((w) => wanted.has(w)))
    .map((memory) => memory.id);
  return ids.length > 0 ? ids : null;
}

/* Replies -------------------------------------------------------------- */

function answer(
  request: string,
  memories: readonly Memory[],
  ran: readonly ToolRun[],
): string {
  const saved = (pattern: RegExp) =>
    memories.find((memory) => pattern.test(memory.text))?.text;
  const name = saved(/^Goes by /i)?.replace(/^Goes by /i, "");
  const short = Boolean(saved(/short answers$/i));
  const imperial = Boolean(saved(/imperial units$/i));
  const diet = saved(/^Is (vegetarian|vegan|pescatarian)\b/i)
    ?.replace(/^Is /i, "")
    .toLowerCase();
  const forTwo = Boolean(saved(/partner|for two/i));
  const ask = request.toLowerCase();

  if (ran.includes("forget_memory"))
    return name
      ? `Done, ${name}. I've forgotten that.`
      : "Done. I've forgotten that.";

  if (/\bforget\b/.test(ask)) return "There's nothing like that saved.";

  if (/what do you (remember|know)|about me/.test(ask)) {
    if (memories.length === 0)
      return "Nothing yet. Tell me about yourself and I'll keep what matters for next time.";
    return [
      name ? `Here's what I have, ${name}:` : "Here's what I have:",
      "",
      ...memories.map((memory) => `- ${memory.text}`),
    ].join("\n");
  }

  if (/\b(dinner|dinners|meal|meals|recipe|recipes|cook)\b/.test(ask)) {
    const dishes =
      diet === "vegan"
        ? [
            "Chickpea and spinach curry with rice",
            "Black bean tacos with lime slaw",
            "Peanut noodles with tofu and broccoli",
            "Lentil ragù with pasta",
            "Sweet potato and coconut dal",
          ]
        : diet
          ? [
              "Chickpea and spinach curry with rice",
              "Black bean tacos with lime slaw",
              "Halloumi traybake with peppers and couscous",
              "Peanut noodles with tofu and broccoli",
              "Mushroom and lentil ragù with pasta",
            ]
          : [
              "Lemon chicken with herby couscous",
              "Salmon, greens and miso rice",
              "Pork and pepper stir-fry",
              "Chickpea and spinach curry with rice",
              "Steak tacos with lime slaw",
            ];
    const lead = `Five ${diet ? `${diet} ` : ""}dinners${forTwo ? " for two" : ""}, each under 30 minutes:`;
    return [
      lead,
      "",
      ...dishes.map((dish, index) => `${index + 1}. ${dish}`),
      ...(short ? [] : ["", "Want a shopping list for the week?"]),
    ].join("\n");
  }

  if (/\b(run|running|marathon|training|train)\b/.test(ask)) {
    const race = saved(/marathon/i);
    const [easy, long] = imperial ? ["3 miles", "5 miles"] : ["5 km", "8 km"];
    const add = imperial ? "half a mile" : "1 km";
    return [
      `Three runs a week${race && /march/i.test(race) ? ", building to March" : ""}:`,
      "",
      `- An easy ${easy} at a pace you can talk at`,
      "- Intervals: 6 x 400 m fast, with a slow lap between",
      `- A long run from ${long}, adding ${add} each week`,
      ...(short
        ? []
        : [
            "",
            "Every fourth week, cut the long run back to let your legs recover.",
          ]),
    ].join("\n");
  }

  if (ran.includes("save_memory"))
    return name
      ? `Got it, ${name}. I'll keep that in mind.`
      : "Got it. I'll keep that in mind.";

  return "This preview answers from a script, so it can plan dinners, sketch a training plan, or say what it remembers. It still saves what you tell it about yourself. Add a model key for real answers.";
}

/* Writing the reply ---------------------------------------------------- */

function callTool(
  writer: UIMessageStreamWriter,
  toolName: ToolRun,
  input: unknown,
) {
  writer.write({
    type: "tool-input-available",
    toolCallId: `call_${crypto.randomUUID()}`,
    toolName,
    input,
  });
}

async function say(writer: UIMessageStreamWriter, text: string) {
  const id = crypto.randomUUID();
  writer.write({ type: "text-start", id });
  for (const delta of text.match(/\S+\s*/g) ?? []) {
    writer.write({ type: "text-delta", id, delta });
    await sleep(16);
  }
  writer.write({ type: "text-end", id });
}
