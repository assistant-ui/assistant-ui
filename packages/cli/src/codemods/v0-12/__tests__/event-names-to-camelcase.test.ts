import { describe, expect, it } from "vitest";
import jscodeshift, { type API } from "jscodeshift";
import transform from "../event-names-to-camelcase";

const j = jscodeshift.withParser("tsx");

function applyTransform(source: string): string | null {
  const fileInfo = {
    path: "test.tsx",
    source,
  };

  const api: API = {
    jscodeshift: j,
    j,
    stats: () => {},
    report: () => {},
  };

  return transform(fileInfo, api, {});
}

function expectTransform(input: string, expectedOutput: string) {
  const output = applyTransform(input);
  expect(output?.trim()).toBe(expectedOutput.trim());
}

function expectNoChange(input: string) {
  const output = applyTransform(input);
  expect(output).toBeNull();
}

describe("event-names-to-camelcase codemod", () => {
  it.each([
    ["thread.run-start", "thread.runStart"],
    ["thread.run-end", "thread.runEnd"],
    ["thread.model-context-update", "thread.modelContextUpdate"],
    ["composer.attachment-add", "composer.attachmentAdd"],
    ["thread-list-item.switched-to", "threadListItem.switchedTo"],
    ["thread-list-item.switched-away", "threadListItem.switchedAway"],
  ])("should migrate %s to %s", (oldName, newName) => {
    expectTransform(
      `useAuiEvent("${oldName}", () => {});`,
      `useAuiEvent("${newName}", () => {});`,
    );
  });

  it("should not change events that are already in camelCase", () => {
    expectNoChange(
      `useAuiEvent("thread.initialize", () => console.log("initialized"));`,
    );

    expectNoChange(`useAuiEvent("composer.send", () => console.log("sent"));`);
  });

  it("should handle multiple event listeners in one file", () => {
    expectTransform(
      `
function MyComponent() {
  useAuiEvent("thread.run-start", () => console.log("started"));
  useAuiEvent("thread.run-end", () => console.log("ended"));
  useAuiEvent("composer.attachment-add", () => console.log("added"));
}
`,
      `
function MyComponent() {
  useAuiEvent("thread.runStart", () => console.log("started"));
  useAuiEvent("thread.runEnd", () => console.log("ended"));
  useAuiEvent("composer.attachmentAdd", () => console.log("added"));
}
`,
    );
  });

  it("should only transform exact string matches", () => {
    // Only exact matches are transformed, not substrings
    expectNoChange(`const message = "The thread.run-start event is great!";`);

    // But exact matches anywhere are transformed
    expectTransform(
      `const eventName = "thread.run-start";`,
      `const eventName = "thread.runStart";`,
    );
  });

  it("should handle template literals", () => {
    expectTransform(
      "const event = `thread.run-start`;",
      "const event = `thread.runStart`;",
    );
  });
});

describe("event-name migration preserves unrelated strings", () => {
  const cases = [
    "constructor",
    "toString",
    "__proto__",
    "hasOwnProperty",
  ].flatMap((name) => [JSON.stringify(name), `\`${name}\``]);

  it.each(cases)("leaves %s unchanged without event renames", (literal) => {
    expectNoChange(`const key = ${literal};`);
  });

  it.each(cases)("preserves %s beside an event rename", (literal) => {
    const source = `import { useAuiEvent } from "@assistant-ui/react";
const key = ${literal};
useAuiEvent("thread.run-start", () => {});`;
    const output = applyTransform(source);
    expect(output).toBe(source.replace("thread.run-start", "thread.runStart"));
    expect(() => j(output!)).not.toThrow();
    expectNoChange(output!);
  });
});
