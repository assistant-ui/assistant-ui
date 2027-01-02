import { describe, expect, it } from "vitest";
import type { PendingAttachment } from "../types/attachment";
import {
  type AttachmentAdapter,
  CompositeAttachmentAdapter,
  fileMatchesAccept,
  SimpleImageAttachmentAdapter,
  SimpleTextAttachmentAdapter,
} from "../adapters/attachment";

describe("fileMatchesAccept", () => {
  it.each([
    ["BACKUP.TAR.GZ", ".tar.gz"],
    [".env", ".env"],
  ])("accepts %s for %s", (name, accept) => {
    expect(fileMatchesAccept({ name, type: "" }, accept)).toBe(true);
  });

  it.each([
    ["png", ".png"],
    ["foo.mjs", ".js"],
  ])("rejects %s for %s", (name, accept) => {
    expect(fileMatchesAccept({ name, type: "" }, accept)).toBe(false);
  });

  it.each([
    ["image/png", "*/*"],
    ["", "*/*"],
    ["application/pdf", "image/*, */*"],
  ])("accepts a file of type %j for %s", (type, accept) => {
    expect(fileMatchesAccept({ name: "file", type }, accept)).toBe(true);
  });

  it("matches MIME types with parameters", () => {
    expect(
      fileMatchesAccept(
        { name: "data.json", type: "application/json; charset=utf-8" },
        "application/json",
      ),
    ).toBe(true);
  });
});

describe("CompositeAttachmentAdapter", () => {
  it.each(["text", "image", "extended text"])(
    "keeps images with text extensions when %s comes first",
    async (first) => {
      const text = new SimpleTextAttachmentAdapter();
      if (first === "extended text") text.accept += ",.log";
      const image = new SimpleImageAttachmentAdapter();
      const adapter = new CompositeAttachmentAdapter(
        first === "image" ? [image, text] : [text, image],
      );
      const file = new File(["png"], "photo.txt", { type: "image/png" });
      expect(await adapter.add({ file })).toMatchObject({ type: "image" });
    },
  );

  it.each(["*/*", "text/plain, */*"])(
    "uses %s as a fallback after explicit matches",
    async (accept) => {
      const fallback = new SimpleTextAttachmentAdapter();
      fallback.accept = accept;
      const adapter = new CompositeAttachmentAdapter([
        new CompositeAttachmentAdapter([fallback]),
        new SimpleImageAttachmentAdapter(),
      ]);
      const image = new File(["png"], "pixel.png", { type: "image/png" });
      const unknown = new File(["text"], "note");
      expect(await adapter.add({ file: image })).toMatchObject({
        type: "image",
      });
      expect(await adapter.add({ file: unknown })).toMatchObject({
        type: "document",
      });
    },
  );
});

describe("SimpleTextAttachmentAdapter", () => {
  const makeFile = (contents: string, name = "notes.md") =>
    new File([contents], name, { type: "text/markdown" });

  it.each([
    ["notes.md", ""],
    ["report.csv", "application/vnd.ms-excel"],
  ])("accepts %s reported as type %j", (name, type) => {
    const { accept } = new SimpleTextAttachmentAdapter();
    expect(fileMatchesAccept({ name, type }, accept)).toBe(true);
  });

  it("rejects an Excel workbook", () => {
    const { accept } = new SimpleTextAttachmentAdapter();
    expect(
      fileMatchesAccept(
        { name: "report.xls", type: "application/vnd.ms-excel" },
        accept,
      ),
    ).toBe(false);
  });

  it("adds a file as a pending document attachment", async () => {
    const pending = (await new SimpleTextAttachmentAdapter().add({
      file: makeFile("hello"),
    })) as PendingAttachment;

    expect(pending).toMatchObject({
      id: expect.any(String),
      type: "document",
      name: "notes.md",
      contentType: "text/markdown",
      status: { type: "requires-action", reason: "composer-send" },
    });
  });

  it("sends the file contents as a text part without FileReader", async () => {
    expect(typeof FileReader).toBe("undefined");

    const adapter = new SimpleTextAttachmentAdapter();
    const pending = (await adapter.add({
      file: makeFile("- retry with backoff\n- cap attempts at 3"),
    })) as PendingAttachment;
    const complete = await adapter.send(pending);

    expect(complete.status).toEqual({ type: "complete" });
    expect(complete.content).toEqual([
      {
        type: "text",
        text: '<attachment name="notes.md">\n- retry with backoff\n- cap attempts at 3\n</attachment>',
      },
    ]);
  });

  it("quotes and escapes filenames in the attachment wrapper", async () => {
    const adapter = new SimpleTextAttachmentAdapter();
    const pending = (await adapter.add({
      file: makeFile("hello", `my "notes" & <draft>'s.md`),
    })) as PendingAttachment;
    const complete = await adapter.send(pending);

    expect(complete.content).toEqual([
      {
        type: "text",
        text: '<attachment name="my &quot;notes&quot; &amp; &lt;draft&gt;\'s.md">\nhello\n</attachment>',
      },
    ]);
  });

  it("remove resolves without error", async () => {
    const adapter: AttachmentAdapter = new SimpleTextAttachmentAdapter();
    const pending = (await adapter.add({
      file: makeFile("hello"),
    })) as PendingAttachment;
    await expect(adapter.remove(pending)).resolves.toBeUndefined();
  });
});

describe("SimpleImageAttachmentAdapter", () => {
  const makeImage = (bytes: number[], name = "pixel.png") =>
    new File([new Uint8Array(bytes)], name, { type: "image/png" });

  it("adds a file as a pending image attachment", async () => {
    const pending = (await new SimpleImageAttachmentAdapter().add({
      file: makeImage([1, 2, 3]),
    })) as PendingAttachment;

    expect(pending).toMatchObject({
      id: expect.any(String),
      type: "image",
      name: "pixel.png",
      contentType: "image/png",
      status: { type: "requires-action", reason: "composer-send" },
    });
  });

  it("sends the file as a base64 data URL without FileReader", async () => {
    expect(typeof FileReader).toBe("undefined");

    const adapter = new SimpleImageAttachmentAdapter();
    const pending = (await adapter.add({
      file: makeImage([137, 80, 78, 71]),
    })) as PendingAttachment;
    const complete = await adapter.send(pending);

    expect(complete.status).toEqual({ type: "complete" });
    expect(complete.content).toEqual([
      {
        type: "image",
        image: "data:image/png;base64,iVBORw==",
        filename: "pixel.png",
      },
    ]);
  });
});
