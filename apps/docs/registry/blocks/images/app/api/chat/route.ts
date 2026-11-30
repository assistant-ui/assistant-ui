import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { z } from "zod";
import {
  isModel,
  isQuality,
  isSize,
  MODELS,
  sizeOf,
} from "../../../lib/models";

export const maxDuration = 300;

const API = "https://api.openai.com/v1/images";

const partSchema = z.looseObject({
  type: z.string(),
  text: z.string().optional(),
  url: z.string().optional(),
  mediaType: z.string().optional(),
});

const bodySchema = z.object({
  messages: z
    .array(z.looseObject({ role: z.string(), parts: z.array(partSchema) }))
    .min(1),
  model: z.string().optional(),
  size: z.string().optional(),
  quality: z.string().optional(),
});

type Message = z.infer<typeof bodySchema>["messages"][number];

const textOf = (message: Message | undefined) =>
  (message?.parts ?? [])
    .flatMap((part) => (part.type === "text" && part.text ? [part.text] : []))
    .join("\n")
    .trim();

const picturesOf = (message: Message | undefined) =>
  (message?.parts ?? []).flatMap((part) =>
    part.type === "file" &&
    part.mediaType?.startsWith("image/") &&
    part.url?.startsWith("data:")
      ? [part.url]
      : [],
  );

const answerSchema = z.object({
  data: z.array(z.object({ b64_json: z.string() })),
});

const errorSchema = z.object({
  error: z.object({
    message: z.string().optional(),
    code: z.string().nullish(),
  }),
});

/** A reply that only says why no picture was made. */
const refusal = (errorText: string) =>
  createUIMessageStreamResponse({
    stream: createUIMessageStream({
      execute: ({ writer }) => writer.write({ type: "error", errorText }),
    }),
  });

class Blocked extends Error {}

export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => undefined));
  if (!body.success)
    return new Response("The request body is not a picture request.", {
      status: 400,
    });

  // Any route file under app/ is a public endpoint on the site that serves it, and this one spends money, so it stays off unless switched on.
  const key = process.env["OPENAI_API_KEY"];
  if (process.env["BLOCKS_LIVE_API"] !== "true" || !key)
    return refusal(
      "Pictures come from OpenAI's image model. Set OPENAI_API_KEY and set BLOCKS_LIVE_API to true in .env.local to make them.",
    );

  const { messages } = body.data;
  const request = messages.findLast((message) => message.role === "user");
  const asked = textOf(request);
  if (!asked) return refusal("Describe the picture first.");

  const model = isModel(body.data.model) ? body.data.model : MODELS[0].id;
  const size = sizeOf(isSize(body.data.size) ? body.data.size : "square").size;
  const quality = isQuality(body.data.quality) ? body.data.quality : "medium";
  // A follow-up changes the newest picture in the chat, along with any attached to the request.
  const pictures = [
    ...picturesOf(
      messages.findLast((message) => message.role === "assistant"),
    ).slice(-1),
    ...picturesOf(request),
  ].slice(0, 4);

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      writer.write({ type: "start" });
      writer.write({ type: "start-step" });
      const response = await fetch(
        `${API}/${pictures.length > 0 ? "edits" : "generations"}`,
        {
          method: "POST",
          signal: req.signal,
          headers: {
            authorization: `Bearer ${key}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model,
            prompt: asked.slice(0, 8000),
            n: 1,
            size,
            quality,
            output_format: "webp",
            output_compression: 85,
            ...(pictures.length > 0 && {
              images: pictures.map((image_url) => ({ image_url })),
            }),
          }),
        },
      );
      try {
        if (!response.ok) {
          const failure = errorSchema.safeParse(
            await response.json().catch(() => undefined),
          );
          const { message, code } = failure.data?.error ?? {};
          if (code === "moderation_blocked") throw new Blocked();
          throw new Error(message ?? `The model answered ${response.status}.`);
        }
        const answer = answerSchema.parse(await response.json());
        for (const picture of answer.data)
          writer.write({
            type: "file",
            url: `data:image/webp;base64,${picture.b64_json}`,
            mediaType: "image/webp",
          });
        writer.write({ type: "finish-step" });
        writer.write({ type: "finish" });
      } catch (error) {
        if (!(error instanceof Blocked)) throw error;
        writer.write({ type: "finish-step" });
        writer.write({ type: "finish", finishReason: "content-filter" });
      }
    },
    onError: (error) =>
      error instanceof Error ? error.message : "The picture could not be made.",
  });

  return createUIMessageStreamResponse({ stream });
}
