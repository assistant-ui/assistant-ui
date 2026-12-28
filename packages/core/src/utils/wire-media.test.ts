import { describe, expect, it } from "vitest";
import {
  resolveDeclaredMediaType,
  resolveFileMediaType,
  resolveImageMediaType,
  toMediaWireUrl,
} from "./wire-media";

const JPEG = "/9j/4AAQSkZJRg==";

describe("resolveImageMediaType", () => {
  it("prefers an image content type over everything else", () => {
    expect(
      resolveImageMediaType(`data:image/png;base64,${JPEG}`, "image/webp"),
    ).toBe("image/webp");
  });

  it("trims whitespace around an image content type", () => {
    expect(resolveImageMediaType(JPEG, " image/webp ")).toBe("image/webp");
  });

  it("ignores a content type that is not an image", () => {
    expect(resolveImageMediaType(JPEG, "application/octet-stream")).toBe(
      "image/jpeg",
    );
  });

  it("ignores a wildcard image content type", () => {
    expect(resolveImageMediaType(JPEG, "image/*")).toBe("image/jpeg");
  });

  it("ignores a wildcard data url media type", () => {
    expect(resolveImageMediaType(`data:image/*;base64,${JPEG}`)).toBe(
      "image/jpeg",
    );
  });

  it("takes the data url declaration when it is an image type", () => {
    expect(
      resolveImageMediaType("data:image/svg+xml,%3Csvg%3E%3C/svg%3E"),
    ).toBe("image/svg+xml");
  });

  it("sniffs through a declaration that is not an image type", () => {
    expect(
      resolveImageMediaType(`data:application/octet-stream;base64,${JPEG}`),
    ).toBe("image/jpeg");
  });

  it("sniffs a bare base64 payload", () => {
    expect(resolveImageMediaType(JPEG)).toBe("image/jpeg");
    expect(resolveImageMediaType("UklG\r\nRt6t\r\nvu9X\r\nRUJQ")).toBe(
      "image/webp",
    );
  });

  it("sniffs image bytes when a data URL omits its media type", () => {
    expect(resolveImageMediaType(`data:;base64,${JPEG}`)).toBe("image/jpeg");
  });

  it("floors to image/png when there are no bytes to read", () => {
    expect(resolveImageMediaType("https://cdn.example.com/photo")).toBe(
      "image/png",
    );
  });

  it("floors to image/png when the bytes match no signature", () => {
    expect(resolveImageMediaType("QUJD")).toBe("image/png");
  });
});

it("reads an explicit URL type but leaves an opaque file id alone", () => {
  const part = { data: "data:text/plain,hello", mimeType: " " };
  expect(
    resolveDeclaredMediaType({ ...part, sourceType: "url" }, "application/pdf"),
  ).toBe("text/plain");
  expect(
    resolveDeclaredMediaType({ ...part, sourceType: "id" }, "application/pdf"),
  ).toBe("application/pdf");
  expect(
    resolveDeclaredMediaType({ data: "https://example.com/file" }),
  ).toBeUndefined();
});

describe("resolveFileMediaType", () => {
  it("uses attachment metadata without interpreting a provider id as a URL", () => {
    const file = {
      type: "file",
      sourceType: "id",
      data: "data:text/plain,hello",
      mimeType: " ",
    } as const;
    expect(resolveFileMediaType(file, " application/pdf ")).toBe(
      "application/pdf",
    );
    expect(resolveFileMediaType(file)).toBe("application/octet-stream");
  });

  it("prefers the declared type", () => {
    expect(
      resolveFileMediaType(
        "data:application/octet-stream;base64,QUJD",
        "application/pdf",
      ),
    ).toBe("application/pdf");
  });

  it("trims whitespace around the declared type", () => {
    expect(resolveFileMediaType("QUJD", " application/pdf ")).toBe(
      "application/pdf",
    );
    expect(resolveFileMediaType("data:text/plain,hello", " ")).toBe(
      "text/plain",
    );
  });

  it("falls back to the data url declaration when none is declared", () => {
    expect(resolveFileMediaType("data:text/plain,hello", "")).toBe(
      "text/plain",
    );
  });

  it.each(["data:;base64,QUJD", "data:;charset=utf-8;base64,QUJD"])(
    "uses the binary default for media-less base64 %s",
    (data) => {
      expect(resolveFileMediaType(data, "")).toBe("application/octet-stream");
    },
  );

  it("uses the text default for media-less non-base64 data", () => {
    expect(resolveFileMediaType("data:;charset=utf-8,hello", "")).toBe(
      "text/plain",
    );
  });

  it("prefers the supplied type over the data URL default", () => {
    expect(resolveFileMediaType("data:;base64,QUJD", "application/pdf")).toBe(
      "application/pdf",
    );
  });

  it("floors to application/octet-stream", () => {
    expect(resolveFileMediaType("QUJD", "")).toBe("application/octet-stream");
  });
});

describe("toMediaWireUrl", () => {
  it("forwards an envelope that agrees byte for byte", () => {
    const payload = "data:image/jpeg;base64,QUJD";
    expect(toMediaWireUrl(payload, "image/jpeg")).toBe(payload);
  });

  it("decodes a percent-encoded payload and keeps the header", () => {
    expect(
      toMediaWireUrl(
        "data:text/plain;charset=utf-8;base64,aGk%3D",
        "text/plain",
      ),
    ).toBe("data:text/plain;charset=utf-8;base64,aGk=");
  });

  it("rebuilds an agreeing envelope whose declared type is padded", () => {
    expect(
      toMediaWireUrl("data:\u00a0image/png\u00a0;base64,aGk=", "image/png"),
    ).toBe("data:image/png;base64,aGk=");
    expect(
      toMediaWireUrl(
        "data: text/plain ;charset=utf-8;base64,aGk=",
        "text/plain",
      ),
    ).toBe("data:text/plain;charset=utf-8;base64,aGk=");
  });

  it("keeps parameters and payload when trimming a percent-encoded declaration", async () => {
    const url = toMediaWireUrl(
      "data: text/plain ;charset=utf-8,one%20two%0Athree",
      "application/pdf",
    );
    expect(url).toBe("data:text/plain;charset=utf-8,one%20two%0Athree");
    const response = await fetch(url);
    expect(await response.text()).toBe("one two\nthree");
  });

  it("stamps malformed declarations without decoding valid MIME tokens", () => {
    expect(toMediaWireUrl("data:%20,hi%20there", "text/plain")).toBe(
      "data:text/plain,hi%20there",
    );
    const token = "data:application/x-%20;base64,QUJD";
    expect(toMediaWireUrl(token, resolveFileMediaType(token))).toBe(token);
  });

  it("rebuilds an envelope that disagrees", () => {
    expect(
      toMediaWireUrl("data:application/octet-stream;base64,QUJD", "image/jpeg"),
    ).toBe("data:image/jpeg;base64,QUJD");
  });

  it.each(["data:;base64,QUJD", "data:;charset=utf-8;base64,"])(
    "stamps the binary default onto media-less base64 %s",
    (payload) => {
      expect(toMediaWireUrl(payload, "application/octet-stream")).toBe(
        `data:application/octet-stream;base64,${payload.split(",")[1]}`,
      );
    },
  );

  it.each([
    ["data:,hello", "data:text/plain,hello"],
    ["data:;charset=utf-8,hello", "data:text/plain;charset=utf-8,hello"],
    ["data: ;charset=utf-8,hello", "data:text/plain;charset=utf-8,hello"],
  ])("stamps a media-less percent-encoded URL %s", (payload, expected) => {
    expect(toMediaWireUrl(payload, "text/plain")).toBe(expected);
  });

  it.each(["data:;base64,QUJD", "data:;charset=utf-8;base64,"])(
    "rebuilds %s when the wire type disagrees with the binary default",
    (payload) => {
      expect(toMediaWireUrl(payload, "text/plain")).toBe(
        `data:text/plain;base64,${payload.split(",")[1]}`,
      );
    },
  );

  it("uses the supplied wire type when a base64 envelope omits one", () => {
    expect(toMediaWireUrl("data:;base64,QUJD", "application/pdf")).toBe(
      "data:application/pdf;base64,QUJD",
    );
  });

  it("wraps a bare base64 payload", () => {
    expect(toMediaWireUrl("QUJD", "application/pdf")).toBe(
      "data:application/pdf;base64,QUJD",
    );
  });

  it.each([
    "https://cdn.example.com/a.pdf",
    "blob:https://app.example/1-2-3",
    "data:text/plain,hello",
  ])("forwards %s untouched", (payload) => {
    expect(toMediaWireUrl(payload, "application/pdf")).toBe(payload);
  });
});
