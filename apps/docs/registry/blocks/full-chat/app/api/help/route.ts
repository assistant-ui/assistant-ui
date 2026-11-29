import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { DEFAULT_MODEL } from "../../../lib/models";
import { languageModel, unlessKeyRefused } from "../../../lib/providers";

export const maxDuration = 30;

const ANSWERS: { match: RegExp; text: string }[] = [
  {
    match: /slash|command|\//i,
    text: "Type / in the message box to see every command. Pick one with the arrow keys and Enter, and its message fills in so you can change it before sending. /prompts opens the whole prompt library.",
  },
  {
    match: /voice|talk|speak|dictat|mic/i,
    text: "Yes. The microphone button types what you say into the message box. The wave button next to it starts a spoken conversation: it listens, answers out loud, and listens again until you end it.",
  },
  {
    match: /another|again|regenerat|version|branch|edit/i,
    text: "Hover a reply and press the circular arrow to get a new version, or open More and pick Regenerate with another model. You can also edit any message you sent. Versions stack up, and the arrows under a message page through them.",
  },
  {
    match: /share|export|copy/i,
    text: "The share button in the header shows the chat the way someone else would read it, and copies the whole transcript as text.",
  },
  {
    match: /model|effort|setting|temperature/i,
    text: "Pick a model from the message box, or open Settings to change the model, how hard it thinks, the temperature and your own instructions.",
  },
  {
    match: /search|find/i,
    text: "Press ⌘F to find words in this chat, or the search button above your chats to look across all of them. ⌘K opens every command.",
  },
];

const FALLBACK =
  "I can help with how this app works: commands, voice, versions of a reply, sharing, models and search. What would you like to know?";

const SYSTEM = `You answer short questions about how to use a chat app. Its features: slash commands (type /), a prompt library, voice dictation and a spoken voice mode, regenerating replies or regenerating with another model, editing sent messages and paging through versions, sharing a transcript, settings (model, reasoning effort, temperature, instructions), find in chat (⌘F), search chats, and a command palette (⌘K). Answer in two or three plain sentences.`;

const bodySchema = z.object({
  messages: z.array(
    z.looseObject({ role: z.string(), parts: z.array(z.unknown()) }),
  ),
});

export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => undefined));
  if (!body.success)
    return new Response("The request body is not a chat request.", {
      status: 400,
    });
  const messages = body.data.messages as unknown as UIMessage[];

  // Any route file under app/ is a public endpoint on the site that serves it, so the model is used only when switched on.
  const picked =
    process.env["BLOCKS_LIVE_API"] === "true"
      ? await languageModel(DEFAULT_MODEL)
      : null;
  if (picked && "model" in picked) {
    const result = streamText({
      abortSignal: req.signal,
      model: picked.model,
      system: SYSTEM,
      messages: await convertToModelMessages(messages),
      maxRetries: 0,
    });
    const stream = await unlessKeyRefused(result.stream);
    if (stream)
      return createUIMessageStreamResponse({
        stream: toUIMessageStream({ stream }),
      });
  }

  const question = (messages.findLast((m) => m.role === "user")?.parts ?? [])
    .map((part) => (part.type === "text" ? part.text : ""))
    .join(" ");
  const answer =
    ANSWERS.find((entry) => entry.match.test(question))?.text ?? FALLBACK;

  return createUIMessageStreamResponse({
    stream: createUIMessageStream({
      execute: async ({ writer }) => {
        writer.write({ type: "start" });
        await new Promise((done) => setTimeout(done, 900));
        const id = crypto.randomUUID();
        writer.write({ type: "text-start", id });
        for (const delta of answer.match(/\s*\S+/g) ?? []) {
          if (req.signal.aborted) return;
          writer.write({ type: "text-delta", id, delta });
          await new Promise((done) => setTimeout(done, 22));
        }
        writer.write({ type: "text-end", id });
        writer.write({ type: "finish" });
      },
    }),
  });
}
