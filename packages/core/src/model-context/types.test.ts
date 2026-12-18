import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nullProtoRecord } from "../utils/record";
import { externallyNamedTool, mergeModelContexts } from "./types";

const provider = (tools: Record<string, any>, priority?: number) =>
  ({ getModelContext: () => ({ tools, priority }) }) as any;

const contextProvider = (context: Record<string, unknown>) =>
  ({ getModelContext: () => context }) as any;

describe("mergeModelContexts", () => {
  it("keeps higher-priority model settings when providers overlap", () => {
    const result = mergeModelContexts(
      new Set([
        contextProvider({
          priority: 0,
          config: { modelName: "low-priority", baseUrl: "https://low.test" },
          callSettings: { temperature: 0.9, topP: 0.8 },
          unstable_composerMetadata: {
            source: "low-priority",
            inherited: true,
          },
        }),
        contextProvider({
          priority: 1000,
          config: { modelName: "high-priority" },
          callSettings: { temperature: 0.1 },
          unstable_composerMetadata: { source: "high-priority" },
        }),
      ]),
    );

    expect(result.config).toEqual({
      modelName: "high-priority",
      baseUrl: "https://low.test",
    });
    expect(result.callSettings).toEqual({ temperature: 0.1, topP: 0.8 });
    expect(result.unstable_composerMetadata).toEqual({
      source: "high-priority",
      inherited: true,
    });
  });

  it.each(["__proto__", "constructor", "toString"])(
    "retains and prioritizes a tool named %s",
    (name) => {
      const highPriorityTool = { description: "high", parameters: {} };
      const lowPriorityTool = { description: "low", parameters: {} };
      const otherTool = { description: "other", parameters: {} };
      const result = mergeModelContexts(
        new Set([
          provider({ [name]: highPriorityTool, ok: otherTool }, 1),
          provider({ [name]: lowPriorityTool }, 0),
        ]),
      );

      expect(Object.keys(result.tools ?? {})).toEqual([name, "ok"]);
      expect(result.tools?.[name]?.description).toBe("high");
    },
  );
});

describe("mergeModelContexts system", () => {
  const systems = () =>
    new Set([
      contextProvider({ system: "low", priority: -1 }),
      contextProvider({ system: "high", priority: 10 }),
      contextProvider({ system: "default" }),
      contextProvider({ priority: 5 }),
    ]);

  it("joins every system in priority order without options", () => {
    expect(mergeModelContexts(systems()).system).toBe("high\n\ndefault\n\nlow");
  });

  it("omits system when no provider sets one", () => {
    const result = mergeModelContexts(new Set([contextProvider({})]));
    expect(Object.hasOwn(result, "system")).toBe(false);
  });

  it("keeps higher-priority parts whole and cuts the first part that does not fit", () => {
    const result = mergeModelContexts(systems(), { maxSystemLength: 16 });
    expect(result.system).toBe("high\n\ndefault\n\nl");
  });

  it("counts separators toward the cap and drops parts with no room left", () => {
    expect(mergeModelContexts(systems(), { maxSystemLength: 6 }).system).toBe(
      "high",
    );
    expect(mergeModelContexts(systems(), { maxSystemLength: 7 }).system).toBe(
      "high\n\nd",
    );
    expect(mergeModelContexts(systems(), { maxSystemLength: 2 }).system).toBe(
      "hi",
    );
  });

  it("does not split a surrogate pair at the cut", () => {
    const result = mergeModelContexts(
      new Set([contextProvider({ system: "ab\u{1F600}cd" })]),
      { maxSystemLength: 3 },
    );
    expect(result.system).toBe("ab");
  });

  it("leaves the system unchanged when it fits the cap", () => {
    expect(mergeModelContexts(systems(), { maxSystemLength: 100 }).system).toBe(
      "high\n\ndefault\n\nlow",
    );
  });

  it("passes parts to mergeSystem in priority order", () => {
    const result = mergeModelContexts(systems(), {
      mergeSystem: (parts) => {
        expect(parts).toEqual([
          { system: "high", priority: 10 },
          { system: "default", priority: 0 },
          { system: "low", priority: -1 },
        ]);
        return parts.map((part) => part.system).join(" | ");
      },
    });
    expect(result.system).toBe("high | default | low");
  });

  it("throws when both maxSystemLength and mergeSystem are passed", () => {
    expect(() =>
      mergeModelContexts(systems(), {
        maxSystemLength: 10,
        mergeSystem: () => "",
      }),
    ).toThrow(/either maxSystemLength or mergeSystem/);
  });
});

describe("mergeModelContexts externally named tools", () => {
  const external = (description: string) =>
    externallyNamedTool({ description, parameters: {} });

  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("registers one under a name no other tool has", () => {
    const tool = external("frame");
    const result = mergeModelContexts(
      new Set([provider({ own: { parameters: {} } }), provider({ tool })]),
    );

    expect(Object.keys(result.tools ?? {})).toEqual(["own", "tool"]);
    expect(result.tools?.tool).toBe(tool);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it.each([
    ["after", 0, false],
    ["before", 0, true],
    ["below", -1, false],
    ["above", 1000, false],
  ])(
    "keeps the application's tool registered %s one with the same name",
    (_, priority, externalFirst) => {
      const own = { description: "own" };
      const providers = [
        provider({ search: own }, priority),
        provider({ search: external("frame") }),
      ];
      if (externalFirst) providers.reverse();
      const merge = () => mergeModelContexts(new Set(providers));

      expect(merge().tools).toEqual({ search: own });
      expect(merge().tools?.search).toBe(own);
      expect(console.warn).toHaveBeenCalledTimes(1);
    },
  );

  it("registers neither of two that share a name", () => {
    const result = mergeModelContexts(
      new Set([
        provider({ search: external("first"), first: external("first") }),
        provider({ search: external("second") }),
      ]),
    );

    expect(Object.keys(result.tools ?? {})).toEqual(["first"]);
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it("registers one that two providers both hold", () => {
    const tool = external("frame");
    const result = mergeModelContexts(
      new Set([provider({ search: tool }), provider({ search: tool })]),
    );

    expect(result.tools?.search).toBe(tool);
  });

  it("keeps the application's tool through a nested merge", () => {
    const own = { description: "own" };
    const nested = mergeModelContexts(
      new Set([provider({ search: external("frame") })]),
    );
    const result = mergeModelContexts(
      new Set([contextProvider(nested), provider({ search: own })]),
    );

    expect(result.tools?.search).toBe(own);
  });

  it("retains one named __proto__", () => {
    const tool = external("frame");
    const result = mergeModelContexts(
      new Set([provider(nullProtoRecord({ ["__proto__"]: tool }))]),
    );

    expect(Object.hasOwn(result.tools ?? {}, "__proto__")).toBe(true);
    expect(Object.getPrototypeOf(result.tools)).toBeNull();
  });
});
