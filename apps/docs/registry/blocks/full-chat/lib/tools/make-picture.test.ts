import type { UIMessage } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attachedPictures,
  makePicture,
  newestPicture,
  pictureTool,
} from "./make-picture";

const OLD = "data:image/webp;base64,b2xk";
const NEW = "data:image/webp;base64,bmV3";
const MINE = "data:image/png;base64,bWluZQ==";

const made = (src: string): UIMessage["parts"][number] => ({
  type: "tool-generate_image",
  toolCallId: src,
  state: "output-available",
  input: { prompt: "a boat" },
  output: { src, width: 1024, height: 1024, prompt: "a boat", edited: false },
});

const chat: UIMessage[] = [
  { id: "1", role: "user", parts: [{ type: "text", text: "a boat" }] },
  { id: "2", role: "assistant", parts: [made(OLD)] },
  { id: "3", role: "user", parts: [{ type: "text", text: "again" }] },
  { id: "4", role: "assistant", parts: [made(NEW)] },
  {
    id: "5",
    role: "user",
    parts: [
      { type: "text", text: "make it red, like this" },
      { type: "file", mediaType: "image/png", url: MINE },
      { type: "file", mediaType: "text/plain", url: "data:text/plain,hi" },
    ],
  },
];

const answer = () =>
  new Response(JSON.stringify({ data: [{ b64_json: "cGlj" }] }), {
    status: 200,
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("finding pictures in a chat", () => {
  it("takes the newest generated picture and only the latest message's image files", () => {
    expect(newestPicture(chat)).toBe(NEW);
    expect(attachedPictures(chat)).toEqual([MINE]);
    expect(newestPicture(chat.slice(0, 1))).toBeUndefined();
  });
});

describe("makePicture", () => {
  it("reports a missing key instead of calling the model", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(
      makePicture({ prompt: "a boat", size: "1024x1024", pictures: [] }),
    ).rejects.toThrow(/OPENAI_API_KEY/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("changes the newest picture with the attached ones when asked", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    const fetch = vi.fn(async () => answer());
    vi.stubGlobal("fetch", fetch);
    const execute = pictureTool(chat).execute;
    const result = await execute?.(
      { prompt: "the boat, red", change_newest: true },
      { toolCallId: "t", messages: [], context: undefined },
    );
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/images/edits");
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: "gpt-image-2.6-flare",
      quality: "medium",
      size: "1024x1024",
      images: [{ image_url: NEW }, { image_url: MINE }],
    });
    expect(result).toMatchObject({
      src: "data:image/webp;base64,cGlj",
      edited: true,
    });
  });

  it("makes a new picture when the request is not a change", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    const fetch = vi.fn(async () => answer());
    vi.stubGlobal("fetch", fetch);
    await pictureTool(chat.slice(0, 4)).execute?.(
      { prompt: "a kite", size: "1536x1024" },
      { toolCallId: "t", messages: [], context: undefined },
    );
    expect(fetch.mock.calls[0]?.[0]).toBe(
      "https://api.openai.com/v1/images/generations",
    );
  });

  it("explains a refusal from the safety check", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: { message: "blocked", code: "moderation_blocked" },
            }),
            { status: 400 },
          ),
      ),
    );
    await expect(
      makePicture({ prompt: "x", size: "1024x1024", pictures: [] }),
    ).rejects.toThrow(/safety check/);
  });
});
