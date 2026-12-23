// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { translatedDomGuardScript } from "./translated-dom-guard";

const { removeChild, insertBefore } = Node.prototype;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  Node.prototype.removeChild = removeChild;
  Node.prototype.insertBefore = insertBefore;
  container.remove();
});

function Label({ count }: { count: number | null }) {
  return (
    <p>
      {count !== null && "Selected "}
      items
    </p>
  );
}

// What Chrome's translator does: each text node is replaced by a <font>
// holding the translated text, and the original node is detached.
function translate(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) {
    const font = document.createElement("font");
    font.textContent = `[${text.data}]`;
    text.replaceWith(font);
  }
}

function render(count: number | null) {
  act(() => root.render(<Label count={count} />));
}

it("throws without the guard when React inserts beside a translated text node", () => {
  render(null);
  translate(container);

  expect(() => render(1)).toThrow(
    expect.objectContaining({ name: "NotFoundError" }),
  );
});

it("keeps rendering a translated page when text appears or disappears", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  new Function(translatedDomGuardScript)();

  render(null);
  translate(container);
  render(1);
  render(null);

  expect(container.textContent).toBe("[items]");
  expect(error).toHaveBeenCalledWith(
    "Cannot insert before a reference node from a different parent",
    expect.anything(),
    expect.anything(),
  );
  expect(error).toHaveBeenCalledWith(
    "Cannot remove a child from a different parent",
    expect.anything(),
    expect.anything(),
  );
});

it("leaves ordinary inserts and removals alone", () => {
  new Function(translatedDomGuardScript)();
  const parent = document.createElement("div");
  const a = parent.appendChild(document.createElement("a"));
  const b = document.createElement("b");

  parent.insertBefore(b, a);
  expect([...parent.children]).toEqual([b, a]);

  parent.removeChild(b);
  expect([...parent.children]).toEqual([a]);
});
