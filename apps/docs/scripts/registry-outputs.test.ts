import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Index } from "../registry/__index__.tsx";
import {
  assertRegistry,
  registryIndex,
  registryItemFiles,
  registryJson,
} from "./registry-outputs.mts";

const appDir = fileURLToPath(new URL("..", import.meta.url));
const outputDir = path.join(appDir, "public", "r");

const readJson = (filePath: string): unknown =>
  JSON.parse(readFileSync(filePath, "utf8"));

describe("generated registry files", () => {
  it("passes the registry checks", () => {
    expect(() => assertRegistry()).not.toThrow();
  });

  it("matches registry.json at the app root and in public/r", () => {
    const expected = registryJson();
    expect(readJson(path.join(appDir, "registry.json"))).toEqual(expected);
    expect(readJson(path.join(outputDir, "registry.json"))).toEqual(expected);
  });

  it("matches every item file in public/r", async () => {
    const itemFiles = await registryItemFiles(appDir);
    expect(readdirSync(outputDir).sort()).toEqual(
      [
        ...[...itemFiles.keys()].map((name) => `${name}.json`),
        "registry.json",
      ].sort(),
    );
    for (const [name, item] of itemFiles) {
      expect(readJson(path.join(outputDir, `${name}.json`))).toEqual(item);
    }
  });

  it("ships no registry source import paths", () => {
    for (const name of readdirSync(outputDir)) {
      if (name === "registry.json") continue;
      const item = readJson(path.join(outputDir, name)) as {
        files: { path: string; content: string }[];
      };
      for (const file of item.files) {
        expect(file.content, `${name}: ${file.path}`).not.toContain(
          "@/registry/",
        );
      }
    }
  });

  it("matches registry/__index__.tsx", () => {
    expect(Index).toEqual(registryIndex());
  });
});
