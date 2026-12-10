/**
 * Chrome's and Safari's page translation, as tests see it: each text node is
 * swapped for nested <font> elements holding the translation (here, the text
 * in capitals), and React keeps pointing at the detached original.
 *
 * React then throws a NotFoundError when it removes such a node or inserts
 * before it, and a text it updates in place never shows. `translate` records
 * each swapped node, and `staleWrites` lists every later write to one.
 */
export function pageTranslation() {
  /** Each swapped text node, with where it was, for the failure message. */
  const swapped = new WeakMap<Node, string>();
  const staleWrites: string[] = [];
  const nodeValue = Object.getOwnPropertyDescriptor(
    Node.prototype,
    "nodeValue",
  )!;
  Object.defineProperty(Node.prototype, "nodeValue", {
    ...nodeValue,
    set(this: Node, value: string | null) {
      const before = nodeValue.get!.call(this) as string | null;
      if (swapped.has(this) && value !== before) {
        staleWrites.push(
          `${JSON.stringify(before)} -> ${JSON.stringify(value)} in ${swapped.get(this)}`,
        );
      }
      nodeValue.set!.call(this, value);
    },
  });

  const translate = (root: Element) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node as Text;
      const parent = text.parentElement?.tagName;
      if (!text.data.trim() || parent === "FONT" || parent === "STYLE")
        continue;
      nodes.push(text);
    }
    for (const text of nodes) {
      const outer = document.createElement("font");
      const inner = document.createElement("font");
      inner.textContent = text.data.toUpperCase();
      outer.append(inner);
      const parent = text.parentElement;
      swapped.set(
        text,
        `<${parent?.tagName.toLowerCase()} class="${parent?.className}">`,
      );
      text.replaceWith(outer);
    }
  };

  const restore = () =>
    Object.defineProperty(Node.prototype, "nodeValue", nodeValue);

  return { translate, staleWrites, restore };
}
