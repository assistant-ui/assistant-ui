import { createUIMessageStream, type UIMessage } from "ai";
import data from "../app/chat/data.json";

/*
 * The scripted model: the route answers with it when it has no key to use.
 * It thinks in steps and then writes a reply, like a reasoning model, so every
 * part of the chat can be tried. Asking again picks another of the suggestion's
 * answers, so regenerating makes a second version to page through.
 */

type Step = { title: string; body: string };

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

const pick = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)]!;

function textOf(message: UIMessage | undefined) {
  return (message?.parts ?? [])
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("\n")
    .trim();
}

/** The names of the files sent with a message. */
function attachedFiles(message: UIMessage | undefined) {
  const names = new Set<string>();
  for (const part of message?.parts ?? []) {
    if (part.type === "file" && part.filename) names.add(part.filename);
    if (part.type === "text")
      for (const [, name] of part.text.matchAll(/<attachment name=([^>]+)>/g))
        names.add(name!.replace(/^"|"$/g, ""));
  }
  return [...names];
}

/** What the person typed, without the files' text that comes with it. */
const typed = (text: string) =>
  text.replace(/<attachment[\s\S]*?<\/attachment>/g, "").trim();

/** The rest of a stopped answer: a new line starts clean, a broken sentence gets an ellipsis. */
const continuation = (rest: string) =>
  /^\s*\n/.test(rest) ? rest.trimStart() : `…${rest.trimStart()}`;

function plan(messages: UIMessage[]): { steps: Step[]; answer: string } {
  const user = messages.findLast((message) => message.role === "user");
  const request = typed(textOf(user));
  const files = attachedFiles(user);

  if (/^continue\b/i.test(request)) {
    const before = messages.slice(0, messages.lastIndexOf(user!));
    const stopped = textOf(before.findLast((m) => m.role === "assistant"));
    const answers = data.suggestions.flatMap((entry) => entry.answers);
    const whole = answers.find(
      (answer) => stopped && answer.startsWith(stopped),
    );
    return {
      steps: [
        {
          title: "Picking up the thread",
          body: "The last reply was stopped partway, so it carries on from there.",
        },
      ],
      answer: whole
        ? continuation(whole.slice(stopped.length))
        : "There's nothing left to finish here. Ask me something new.",
    };
  }

  const known = data.suggestions.find(
    (entry) =>
      entry.prompt.toLowerCase() === request.toLowerCase() ||
      request.toLowerCase().includes(entry.title.toLowerCase()),
  );
  const fileNote =
    files.length > 0 ? `I can see you attached ${files.join(", ")}. ` : "";

  if (known) {
    return { steps: known.reasoning, answer: fileNote + pick(known.answers) };
  }

  const short = request.length > 80 ? `${request.slice(0, 77)}…` : request;
  return {
    steps: [
      {
        title: "Reading the request",
        body: short
          ? `The message asks: “${short}”.`
          : "The message has files but no question.",
      },
      {
        title: "Checking what this preview can do",
        body: "There is no model key here, so the reply comes from a script.",
      },
    ],
    answer:
      fileNote +
      pick([
        "This preview runs without a model, so it can't answer that properly. Try one of the suggestions to see a full reply, or add an OpenAI key to talk to a real model.",
        "I'm a scripted stand-in for a model here, so I only know a few answers. Pick a suggestion from a new chat, or add an OpenAI key and ask me anything.",
      ]),
  };
}

async function stream(
  write: (delta: string) => void,
  text: string,
  pace: number,
) {
  for (const delta of text.match(/\S+\s*/g) ?? []) {
    write(delta);
    await sleep(pace);
  }
}

export function scriptedReply(messages: UIMessage[]) {
  const { steps, answer } = plan(messages);
  return createUIMessageStream({
    execute: async ({ writer }) => {
      writer.write({ type: "start" });
      writer.write({ type: "start-step" });

      const reasoning = crypto.randomUUID();
      writer.write({ type: "reasoning-start", id: reasoning });
      await sleep(400);
      const thoughts = steps
        .map((step) => `**${step.title}**\n\n${step.body}`)
        .join("\n\n");
      await stream(
        (delta) =>
          writer.write({ type: "reasoning-delta", id: reasoning, delta }),
        thoughts,
        30,
      );
      writer.write({ type: "reasoning-end", id: reasoning });

      const text = crypto.randomUUID();
      writer.write({ type: "text-start", id: text });
      await stream(
        (delta) => writer.write({ type: "text-delta", id: text, delta }),
        answer,
        28,
      );
      writer.write({ type: "text-end", id: text });

      writer.write({ type: "finish-step" });
      writer.write({ type: "finish" });
    },
  });
}
