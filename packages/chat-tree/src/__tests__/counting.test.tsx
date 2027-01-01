// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { ChatTreeRenderer } from "../react/renderer.tsx";
import { proseOf } from "../server/prose.ts";
import { countingComponents } from "./counting.tsx";

it("draws what the defaults draw, and counts each component once", async () => {
  const [note, tasks, image, section] = await proseOf(
    "Claim[^1].\n\n- [x] done\n\n![A map](https://a.example/map.png)\n\n[^1]: A note.",
  );
  const link = {
    type: "element" as const,
    tagName: "a",
    properties: { href: "javascript:alert(1)" },
    children: [{ type: "text" as const, value: "x" }],
  };
  const tree = {
    type: "root",
    children: [note!, tasks!, image!, section!, link],
  };
  const { components, renders } = countingComponents();
  const counted = render(
    <ChatTreeRenderer tree={tree} components={components} />,
  ).container;
  const count = renders.count;
  const plain = render(<ChatTreeRenderer tree={tree} />).container;

  expect(counted.innerHTML).toBe(plain.innerHTML);
  expect(counted.querySelector("section[data-footnotes]")).not.toBeNull();
  // Text nodes run a component too; every element drawn here is one component's.
  const texts = (function count(node: Node): number {
    return node.nodeType === Node.TEXT_NODE
      ? 1
      : [...node.childNodes].reduce((n, child) => n + count(child), 0);
  })(counted);
  expect(count).toBe(counted.querySelectorAll("*").length + texts);
});
