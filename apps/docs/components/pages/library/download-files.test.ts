import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createFilesZip, downloadFileName } from "./download-files";

describe("download files", () => {
  it("names a single-file download after the basename", () => {
    expect(
      downloadFileName("components/assistant-ui/elements/loading-state.tsx"),
    ).toBe("loading-state.tsx");
    expect(downloadFileName("README.md")).toBe("README.md");
  });

  it("zips files under their paths", () => {
    const entries = unzipSync(
      createFilesZip([
        { target: "demo/loading-state.tsx", content: "demo" },
        {
          target: "components/assistant-ui/elements/loading-state.tsx",
          content: "main",
        },
      ]),
    );

    expect(strFromU8(entries["demo/loading-state.tsx"]!)).toBe("demo");
    expect(
      strFromU8(entries["components/assistant-ui/elements/loading-state.tsx"]!),
    ).toBe("main");
  });
});
