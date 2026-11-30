import { tool, type UIMessage } from "ai";
import { z } from "zod";

const API = "https://api.openai.com/v1/images";

export const PICTURE_MODEL = "gpt-image-2.6-flare";

export const PICTURE_SIZES = ["1024x1024", "1024x1536", "1536x1024"] as const;

const answerSchema = z.object({
  data: z.array(z.object({ b64_json: z.string() })).min(1),
});

const errorSchema = z.object({
  error: z.object({
    message: z.string().optional(),
    code: z.string().nullish(),
  }),
});

type Part = UIMessage["parts"][number];

const pictureOf = (part: Part): string | undefined => {
  if (part.type === "file")
    return part.mediaType.startsWith("image/") && part.url.startsWith("data:")
      ? part.url
      : undefined;
  if (part.type !== "tool-generate_image" || part.state !== "output-available")
    return undefined;
  const src = (part.output as { src?: unknown } | undefined)?.src;
  return typeof src === "string" && src.startsWith("data:") ? src : undefined;
};

/** The picture made last in the chat: a finished generate_image result or an image file in a reply. */
export function newestPicture(messages: readonly UIMessage[]) {
  for (const message of [...messages].reverse()) {
    if (message.role !== "assistant") continue;
    const found = message.parts.map(pictureOf).findLast(Boolean);
    if (found) return found;
  }
  return undefined;
}

/** Image files the person attached to their latest message. */
export function attachedPictures(messages: readonly UIMessage[]) {
  const latest = messages.findLast((message) => message.role === "user");
  return (latest?.parts ?? []).flatMap((part) =>
    part.type === "file" ? (pictureOf(part) ?? []) : [],
  );
}

export interface Picture {
  src: string;
  width: number;
  height: number;
  prompt: string;
  /** True when the picture started from earlier ones (the newest in the chat, or attached ones). */
  edited: boolean;
}

/** Makes one picture with OpenAI's image model, from the prompt alone or starting from up to four pictures. */
export async function makePicture({
  prompt,
  size,
  pictures,
  signal,
}: {
  prompt: string;
  size: (typeof PICTURE_SIZES)[number];
  pictures: readonly string[];
  signal?: AbortSignal | undefined;
}): Promise<Picture> {
  const key = process.env["OPENAI_API_KEY"];
  if (!key)
    throw new Error(
      "Pictures come from OpenAI's image model, and no OpenAI key is set. Set OPENAI_API_KEY in .env.local to make them.",
    );
  const from = pictures.slice(0, 4);
  const response = await fetch(
    `${API}/${from.length > 0 ? "edits" : "generations"}`,
    {
      method: "POST",
      ...(signal ? { signal } : {}),
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: PICTURE_MODEL,
        prompt: prompt.slice(0, 8000),
        n: 1,
        size,
        quality: "medium",
        output_format: "webp",
        output_compression: 85,
        ...(from.length > 0 && {
          images: from.map((image_url) => ({ image_url })),
        }),
      }),
    },
  );
  if (!response.ok) {
    const failure = errorSchema.safeParse(
      await response.json().catch(() => undefined),
    );
    const { message, code } = failure.data?.error ?? {};
    if (code === "moderation_blocked")
      throw new Error(
        "OpenAI's safety check turned this picture down. Try describing it differently.",
      );
    throw new Error(message ?? `The image model answered ${response.status}.`);
  }
  const answer = answerSchema.parse(await response.json());
  const [width = 1024, height = 1024] = size.split("x").map(Number);
  return {
    src: `data:image/webp;base64,${answer.data[0]?.b64_json ?? ""}`,
    width,
    height,
    prompt,
    edited: from.length > 0,
  };
}

/**
 * The generate_image tool for one chat request. Given the chat's messages it can change the
 * newest picture and start from the person's attached ones; without them it makes new pictures only.
 */
export function pictureTool(messages: readonly UIMessage[] = []) {
  return tool({
    description:
      "Make a picture with OpenAI's image model and show it to the person. Use when they ask for an image, a picture, a drawing, a photo, a logo, a poster or similar. When they ask to change the picture made last in this chat, set change_newest and describe the whole picture as it should look after the change. Image files they attached to their message are always used as references.",
    inputSchema: z.object({
      prompt: z
        .string()
        .describe(
          "A full description of the picture: subject, style, light, colours, backdrop",
        ),
      size: z
        .enum(PICTURE_SIZES)
        .optional()
        .describe("1024x1024 square, 1024x1536 portrait, 1536x1024 landscape"),
      change_newest: z
        .boolean()
        .optional()
        .describe("True to change the picture made last in this chat"),
    }),
    execute: async (input, { abortSignal }) => {
      const newest = input.change_newest ? newestPicture(messages) : undefined;
      return makePicture({
        prompt: input.prompt,
        size: input.size ?? "1024x1024",
        pictures: [...(newest ? [newest] : []), ...attachedPictures(messages)],
        signal: abortSignal,
      });
    },
    toModelOutput: ({ output }) => ({
      type: "text",
      value: `${output.edited ? "Changed" : "Made"} the picture (${output.width}×${output.height}) and showed it to the person. They can see it; don't describe it back in detail.`,
    }),
  });
}
