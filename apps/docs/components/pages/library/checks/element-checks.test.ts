import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ELEMENTS,
  elementRegistryName,
} from "@/components/pages/elements/registry";
import { getWiredDemo } from "@/components/pages/library/demos/wired/wired";
import { registry as publishedItems } from "../../../../../registry/src/registry";
import {
  checkElementDemos,
  checkElementInstall,
  checkElementPlatforms,
  checkElementSource,
  failedChecks,
  installRegistry,
} from "./element-checks";
import baseline from "./element-checks.baseline.json";

const ELEMENTS_DIR = path.join(
  process.cwd(),
  "..",
  "..",
  "packages",
  "ui",
  "src",
  "components",
  "react",
  "assistant-ui",
  "elements",
);
const NATIVE_DIR = path.join(
  ELEMENTS_DIR,
  "..",
  "..",
  "..",
  "react-native",
  "assistant-ui",
  "elements",
);
const BASELINE = path.join(__dirname, "element-checks.baseline.json");

const found = (source: string, key: string) =>
  checkElementSource(source)
    .flatMap((group) => group.items)
    .find((item) => item.key === key)!.found;

describe("element checks", () => {
  it("passes a source drawn from the surfaces, the tokens and the scales", () => {
    expect(
      failedChecks(
        checkElementSource(
          'import { paper } from "./surfaces";\nconst a = "rounded-2xl bg-background p-3 text-sm text-destructive transition-colors motion-reduce:transition-none";',
        ),
      ),
    ).toEqual([]);
  });

  it("names each value a theme cannot reach", () => {
    const source =
      'import { paper } from "./surfaces";\nconst a = "rounded-[20px] text-[13px] gap-[3px] bg-zinc-900 text-white text-blue-500 fill-[#D97757] p-2 rounded-full";';
    expect(found(source, "radius")).toEqual(["rounded-[20px]"]);
    expect(found(source, "type")).toEqual(["text-[13px]"]);
    expect(found(source, "spacing")).toEqual(["gap-[3px]"]);
    expect(found(source, "colors")).toEqual([
      "#D97757",
      "bg-zinc-900",
      "text-blue-500",
      "text-white",
    ]);
  });

  it("allows a fixed hue for status and names any other", () => {
    const source = 'const a = "text-red-500 bg-emerald-500 text-violet-400";';
    expect(found(source, "status-hues")).toEqual(["text-violet-400"]);
  });

  it("names shadows, glass and motion with no reduced fallback", () => {
    const source =
      'const a = "shadow-lg shadow-none backdrop-blur transition-all";';
    expect(found(source, "flat")).toEqual(["backdrop-blur", "shadow-lg"]);
    expect(found(source, "reduced-motion")).toEqual(["no motion-reduce"]);
    expect(found(source, "surfaces")).toEqual(["no surfaces import"]);
  });

  it("names each icon a project cannot swap, and passes an element with none", () => {
    const fixed =
      'import { CheckIcon, type LucideIcon, XIcon } from "lucide-react";\nimport { GitHubIcon } from "@/components/icons/github";\nconst a = <button><svg><path d="M0 0" /></svg></button>;';
    expect(found(fixed, "icons")).toEqual([
      "CheckIcon",
      "GitHubIcon",
      "XIcon",
      "inline svg path",
    ]);
    expect(found(fixed, "focus")).toEqual(["no focus-visible style"]);
    expect(
      found(`${fixed}\ntype Props = { icons?: Partial<Icons> };`, "icons"),
    ).toEqual([]);
    const none = checkElementSource('const a = "p-2";')
      .flatMap((group) => group.items)
      .find((item) => item.key === "icons")!;
    expect(none.found).toEqual([]);
  });

  it("asks for a React Native twin with the same exports", () => {
    const source =
      "export function Card() {}\nexport const cardLabel = 1;\nexport type CardProps = {};";
    const failed = (native: string | null) =>
      checkElementPlatforms({ source, native }).items[0]!.found;
    expect(failed(null)).toEqual(["no native file"]);
    expect(failed("export function Card() {}")).toEqual(["cardLabel"]);
    expect(
      failed("export const cardLabel = 2;\nexport function Card() {}"),
    ).toEqual([]);
  });

  it("asks for a wired demo", () => {
    expect(failedChecks([checkElementDemos({ wired: false })])).toEqual([
      "demos/wired",
    ]);
    expect(failedChecks([checkElementDemos({ wired: true })])).toEqual([]);
  });

  it("names each import that installing the item leaves missing", () => {
    const registry = installRegistry([
      {
        name: "elements-surfaces",
        files: [{ path: "components/assistant-ui/elements/surfaces.tsx" }],
        registryDependencies: ["https://r.assistant-ui.com/range.json"],
      },
      {
        name: "range",
        files: [{ path: "components/assistant-ui/utils/range.ts" }],
      },
    ]);
    const group = checkElementInstall(
      {
        name: "elements-card",
        files: [
          {
            path: "components/assistant-ui/elements/card.tsx",
            content:
              'import { useState } from "react";\nimport { XIcon } from "lucide-react";\nimport { motion } from "motion/react";\nimport { cn } from "@/lib/utils";\nimport { Button } from "@/components/ui/button";\nimport { Badge } from "@/components/ui/badge";\nimport { paper } from "./surfaces";\nimport { take } from "../utils/range";\nimport { other } from "./other";',
          },
        ],
        dependencies: ["lucide-react"],
        registryDependencies: [
          "button",
          "https://r.assistant-ui.com/elements-surfaces.json",
        ],
      },
      registry,
    );
    expect(group.items.map((item) => item.found)).toEqual([
      ["motion"],
      ["./other", "@/components/ui/badge"],
    ]);
  });

  // `UPDATE_ELEMENT_CHECKS=1 vitest run components/pages/library/checks`
  // rewrites the baseline after an element is fixed.
  it("holds every element to the checks it already passes", () => {
    const registry = installRegistry(publishedItems);
    const current = Object.fromEntries(
      ELEMENTS.flatMap((element) => {
        if (!element.file) return [];
        const name = elementRegistryName(element);
        const item = publishedItems.find((entry) => entry.name === name);
        return [
          [
            element.slug,
            failedChecks([
              ...checkElementSource(
                readFileSync(path.join(ELEMENTS_DIR, element.file), "utf8"),
              ),
              ...(item
                ? [
                    checkElementInstall(
                      {
                        ...registry.get(name),
                        name,
                        files: (item.files ?? []).map((file) => ({
                          path: file.target ?? file.path,
                          content: readFileSync(
                            path.join(
                              process.cwd(),
                              "..",
                              "registry",
                              file.sourcePath ?? file.path,
                            ),
                            "utf8",
                          ),
                        })),
                      },
                      registry,
                    ),
                  ]
                : []),
              checkElementPlatforms({
                source: readFileSync(
                  path.join(ELEMENTS_DIR, element.file),
                  "utf8",
                ),
                native: existsSync(path.join(NATIVE_DIR, element.file))
                  ? readFileSync(path.join(NATIVE_DIR, element.file), "utf8")
                  : null,
              }),
              checkElementDemos({
                wired: getWiredDemo(name) !== undefined,
              }),
            ]),
          ] as const,
        ];
      })
        .filter(([, failed]) => failed.length > 0)
        .sort(([a], [b]) => a.localeCompare(b)),
    );
    if (process.env["UPDATE_ELEMENT_CHECKS"])
      writeFileSync(BASELINE, `${JSON.stringify(current, null, 2)}\n`);
    else expect(current).toEqual(baseline);
  });
});
