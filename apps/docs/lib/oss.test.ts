import { describe, expect, it } from "vitest";
import { OSS_PROJECTS, ossDestinations, ossRepoUrl } from "./oss";

describe("OSS projects", () => {
  it("links Remote Components to its site and source without an npm install", () => {
    const project = OSS_PROJECTS.find(
      (entry) => entry.id === "remote-components",
    );
    expect(ossDestinations(project!).map((link) => link.href)).toEqual([
      "/remote-components",
      "https://github.com/assistant-ui/assistant-ui/tree/main/packages/remote-components-host-react",
    ]);
  });

  it("includes react-o11y with its site, package, and source links", () => {
    const project = OSS_PROJECTS.find((entry) => entry.id === "react-o11y");
    expect(project).toMatchObject({
      name: "react-o11y",
      site: "/react-o11y",
      npm: "@assistant-ui/react-o11y",
      path: "packages/react-o11y",
      category: "primitives",
    });
    expect(ossRepoUrl(project!)).toBe(
      "https://github.com/assistant-ui/assistant-ui/tree/main/packages/react-o11y",
    );
  });
});
