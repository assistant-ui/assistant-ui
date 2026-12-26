import { describe, it, expect } from "vitest";
import {
  dataUrlMediaType,
  httpUrlPattern,
  parseBase64,
  parseDataUrl,
  resolveFilePartSource,
} from "./data-url";

describe("parseBase64", () => {
  it.each([
    "aGk=",
    "aGk",
    "aA==",
    "aA",
    "PHN2Zy8+",
    "AAABAAEAEBAAAAAAIABoBAAAFgAAACgAAAA=",
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAA\r\nAABJRU5ErkJggg==\n",
  ])(
    "recognizes bare base64 %j without requiring an image signature",
    (value) => {
      expect(parseBase64(value)).not.toBeNull();
    },
  );

  it.each([
    "",
    " \n",
    "a",
    "a===",
    "aGk==",
    "https://example.com/cat.png",
    "data:image/png;base64,aGk=",
    "/uploads/cat.png",
    "/9j/uploads/cat.png",
    "../cat.png",
  ])("rejects non-base64 reference %j", (value) => {
    expect(parseBase64(value)).toBeNull();
  });

  it.each(["/uploads/cat", "abc123"])(
    "classifies the base64-alphabet reference %j as base64",
    (value) => {
      expect(parseBase64(value)).toBe(value);
    },
  );

  it.each([
    ["aGk=", "aGk="],
    ["aGk", "aGk"],
    [" /9j/4AAQ\r\nSkZJRg==\t\n", "/9j/4AAQSkZJRg=="],
  ])("returns compact bytes for %j", (value, expected) => {
    expect(parseBase64(value)).toBe(expected);
  });
});

describe("parseDataUrl", () => {
  it.each([
    ["aGk%3D", "aGk="],
    ["%2B%2F8%3D", "+/8="],
    ["%2b%2f8%3d", "+/8="],
  ])("extracts percent-encoded base64 bytes from %s", (payload, expected) => {
    expect(
      parseDataUrl(`data:application/octet-stream;base64,${payload}`),
    ).toEqual({
      mimeType: "application/octet-stream",
      data: expected,
    });
  });

  it("matches the platform's decoded data URL bytes", async () => {
    const value = "data:text/plain;base64,aGk%3D";
    const response = await fetch(value);
    const bytes = Buffer.from(await response.arrayBuffer());

    expect(parseDataUrl(value)?.data).toBe(bytes.toString("base64"));
  });

  it("percent-decodes once without interpreting a bare plus as a space", () => {
    expect(parseDataUrl("data:;base64,%253D")?.data).toBe("%3D");
    expect(parseDataUrl("data:;base64,+/8=")?.data).toBe("+/8=");
  });

  it("keeps extraction non-throwing for malformed escapes and non-UTF8 bytes", () => {
    expect(parseDataUrl("data:;base64,aGk%ZZ")?.data).toBe("aGk%ZZ");
    expect(parseDataUrl("data:;base64,%FF")?.data).toBe("\xff");
  });

  it.each([
    "data:;base64,aGk=",
    "data:;charset=utf-8;base64,aGk=",
    "DATA:;BASE64,aGk=",
  ])("defaults an omitted base64 media type to binary for %s", (value) => {
    expect(parseDataUrl(value)).toEqual({
      mimeType: "application/octet-stream",
      data: "aGk=",
    });
  });

  it("allows an empty payload with an omitted media type", () => {
    expect(parseDataUrl("data:;base64,")).toEqual({
      mimeType: "application/octet-stream",
      data: "",
    });
  });

  it("parses a base64 data URL", () => {
    expect(parseDataUrl("data:image/png;base64,aGVsbG8=")).toEqual({
      mimeType: "image/png",
      data: "aGVsbG8=",
    });
  });

  it("parses a data URL with extra parameters", () => {
    expect(parseDataUrl("data:text/plain;charset=utf-8;base64,aGk=")).toEqual({
      mimeType: "text/plain",
      data: "aGk=",
    });
  });

  it("returns null for non-base64 data URLs", () => {
    expect(parseDataUrl("data:text/plain,hello")).toBeNull();
  });

  it.each([
    [
      "line feed",
      "data:image/png;base64,iVBORw0KGgo\nAAAANSUhEUg==",
      "iVBORw0KGgoAAAANSUhEUg==",
    ],
    [
      "CRLF folding as in MIME",
      "data:image/png;base64,iVBORw0KGgo\r\nAAAANSUhEUg==",
      "iVBORw0KGgoAAAANSUhEUg==",
    ],
    [
      "a trailing newline only",
      "data:image/png;base64,iVBORw0KGgo=\n",
      "iVBORw0KGgo=",
    ],
    ["tab and space folding", "data:;base64,aGVs\tbG8g d29y", "aGVsbG8gd29y"],
    [
      "a percent-encoded line feed",
      "data:image/png;base64,iVBORw0KGgo%0AAAAANSUhEUg==",
      "iVBORw0KGgoAAAANSUhEUg==",
    ],
  ])("compacts a payload split by %s", (_label, value, expected) => {
    expect(parseDataUrl(value)).toEqual({
      mimeType: value.startsWith("data:image/png")
        ? "image/png"
        : "application/octet-stream",
      data: expected,
    });
  });

  it("parses a data URL with an empty payload as zero-byte data", () => {
    expect(parseDataUrl("data:image/png;base64,")).toEqual({
      mimeType: "image/png",
      data: "",
    });
  });

  it("uses a contextual media type when the URL omits one", () => {
    expect(
      parseDataUrl("data:;charset=utf-8;base64,SGVsbG8=", "text/markdown"),
    ).toEqual({
      mimeType: "text/markdown",
      data: "SGVsbG8=",
    });
  });

  it("parses an uppercase scheme", () => {
    expect(parseDataUrl("DATA:image/png;base64,aGVsbG8=")).toEqual({
      mimeType: "image/png",
      data: "aGVsbG8=",
    });
  });

  it("parses a mixed-case scheme and base64 token", () => {
    expect(parseDataUrl("Data:image/png;Base64,aGVsbG8=")).toEqual({
      mimeType: "image/png",
      data: "aGVsbG8=",
    });
  });

  it("trims whitespace around the captured mime type", () => {
    expect(parseDataUrl("data: image/png ;base64,aGVsbG8=")).toEqual({
      mimeType: "image/png",
      data: "aGVsbG8=",
    });
  });

  it("treats a whitespace-only mime type as omitted", () => {
    expect(parseDataUrl("data: ;base64,aGk=")).toEqual({
      mimeType: "application/octet-stream",
      data: "aGk=",
    });
    expect(parseDataUrl("data:;base64,aGk=", " ")).toEqual({
      mimeType: "application/octet-stream",
      data: "aGk=",
    });
  });

  it("preserves the explicit empty fallback for detecting an absent declaration", () => {
    expect(parseDataUrl("data:;base64,aGk=", "")?.mimeType).toBe("");
  });

  it.each(["%20", "image/", "text/pla in", "a/b/c"])(
    "ignores a malformed declaration %j",
    (type) => {
      const data = `data:${type};base64,QUJD`;
      expect(parseDataUrl(data, "image/png")).toEqual({
        mimeType: "image/png",
        data: "QUJD",
      });
      expect(dataUrlMediaType(data)).toBe("application/octet-stream");
    },
  );

  it("treats a non-string fallback as omitted", () => {
    expect(
      parseDataUrl("data:;base64,aGk=", null as unknown as string),
    ).toEqual({
      mimeType: "application/octet-stream",
      data: "aGk=",
    });
  });

  it("lowercases the captured mime type", () => {
    expect(parseDataUrl("data:IMAGE/PNG;base64,aGVsbG8=")).toEqual({
      mimeType: "image/png",
      data: "aGVsbG8=",
    });
  });

  it("returns null for plain strings", () => {
    expect(parseDataUrl("aGVsbG8=")).toBeNull();
  });

  it("returns null for http URLs", () => {
    expect(parseDataUrl("https://example.com/a.png")).toBeNull();
  });
});

describe("dataUrlMediaType", () => {
  it.each([
    "data:,hello",
    "data:;charset=utf-8,hello",
    "DATA:,",
    "data:TEXT/PLAIN;charset=US-ASCII;base64,SGVsbG8=",
  ])("returns the same bare type for %s", (value) => {
    expect(dataUrlMediaType(value)).toBe("text/plain");
  });

  it.each(["data:;base64,SGVsbG8=", "data:;charset=utf-8;base64,SGVsbG8="])(
    "uses the binary default for media-less base64 %s",
    (value) => {
      expect(dataUrlMediaType(value)).toBe("application/octet-stream");
    },
  );

  it("uses the text default when base64 is not the final header token", () => {
    expect(dataUrlMediaType("data:;base64;charset=utf-8,hello")).toBe(
      "text/plain",
    );
  });

  it("preserves an explicit non-text media type without its parameters", () => {
    expect(
      dataUrlMediaType("data:IMAGE/SVG+XML;charset=utf-8,%3Csvg/%3E"),
    ).toBe("image/svg+xml");
  });

  it("trims whitespace around the declared type", () => {
    expect(dataUrlMediaType("data: text/plain ;charset=utf-8,hello")).toBe(
      "text/plain",
    );
    expect(dataUrlMediaType("data: ;base64,SGVsbG8=")).toBe(
      "application/octet-stream",
    );
  });

  it.each(["SGVsbG8=", "https://example.com/file", "data:"])(
    "does not infer a data URL default for %s",
    (value) => {
      expect(dataUrlMediaType(value)).toBeUndefined();
    },
  );
});

describe("httpUrlPattern", () => {
  it.each(["http://example.com", "https://example.com", "HTTPS://EXAMPLE.COM"])(
    "matches %s",
    (value) => {
      expect(httpUrlPattern.test(value)).toBe(true);
    },
  );

  it.each(["ftp://example.com", "data:image/png;base64,aGk=", "/relative"])(
    "does not match %s",
    (value) => {
      expect(httpUrlPattern.test(value)).toBe(false);
    },
  );
});

describe("resolveFilePartSource", () => {
  it("unwraps percent-encoded base64 without decoding opaque data", () => {
    expect(
      resolveFilePartSource({
        data: "data:application/pdf;base64,aGk%3D",
        mimeType: "application/pdf",
      }),
    ).toEqual({
      kind: "data",
      data: "aGk=",
      mimeType: "application/pdf",
    });
    expect(
      resolveFilePartSource({
        data: "aGk%3D",
        mimeType: "application/pdf",
      }),
    ).toEqual({
      kind: "data",
      data: "aGk%3D",
      mimeType: "application/pdf",
    });
  });

  it.each(["application/octet-stream", "image/png", "audio/wav", "text/plain"])(
    "extracts bytes while retaining the declared %s type when the URL omits it",
    (mimeType) => {
      expect(
        resolveFilePartSource({
          data: "data:;base64,SGk=",
          mimeType,
        }),
      ).toEqual({ kind: "data", data: "SGk=", mimeType });
    },
  );

  it("uses an explicit url source type for opaque values", () => {
    expect(
      resolveFilePartSource({
        data: "provider-file-id",
        mimeType: "application/pdf",
        sourceType: "url",
      }),
    ).toEqual({ kind: "url", url: "provider-file-id" });
  });

  it("keeps a non-base64 data URL out of inline byte fields", () => {
    const data = "data:audio/wav,%52%49%46%46";
    expect(resolveFilePartSource({ data, mimeType: "" })).toEqual({
      kind: "url",
      url: data,
    });
  });

  it("uses http URLs as url sources", () => {
    expect(
      resolveFilePartSource({
        data: "https://example.com/file.pdf",
        mimeType: "application/pdf",
      }),
    ).toEqual({ kind: "url", url: "https://example.com/file.pdf" });
  });

  it("decodes data URLs and uses their media type", () => {
    expect(
      resolveFilePartSource({
        data: "data:image/png;base64,aGVsbG8=",
        mimeType: "application/octet-stream",
      }),
    ).toEqual({
      kind: "data",
      data: "aGVsbG8=",
      mimeType: "image/png",
    });
  });

  it("decodes data URLs without a media type using the part media type", () => {
    expect(
      resolveFilePartSource({
        data: "data:;base64,SGVsbG8=",
        mimeType: "application/pdf",
      }),
    ).toEqual({
      kind: "data",
      data: "SGVsbG8=",
      mimeType: "application/pdf",
    });
  });

  it("uses the binary data URL default when neither source declares a media type", () => {
    expect(
      resolveFilePartSource({
        data: "data:;base64,SGVsbG8=",
        mimeType: "",
      }),
    ).toEqual({
      kind: "data",
      data: "SGVsbG8=",
      mimeType: "application/octet-stream",
    });
  });

  it.each(["SGVsbG8=", "data:;base64,SGVsbG8="])(
    "uses a binary default for %s with a blank media type",
    (data) => {
      expect(resolveFilePartSource({ data, mimeType: " " })).toEqual({
        kind: "data",
        data: "SGVsbG8=",
        mimeType: "application/octet-stream",
      });
    },
  );

  it("passes through opaque data with its declared media type", () => {
    expect(
      resolveFilePartSource({
        data: "provider-file-id",
        mimeType: "application/pdf",
      }),
    ).toEqual({
      kind: "data",
      data: "provider-file-id",
      mimeType: "application/pdf",
    });
  });
});
