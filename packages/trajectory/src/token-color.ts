import { TOKEN_CLASSES } from "./tree/nodes.ts";

/** A token class's color (the plain one's, for a class it doesn't know): github-light's and github-dark-dimmed's, unless the page sets `--aui-tok-<class>`. */
export function tokenColor(cls: number): string {
  const [name, light, dark] =
    (Number.isInteger(cls) && TOKEN_CLASSES[cls]) || TOKEN_CLASSES[0]!;
  return `var(--aui-tok-${name}, light-dark(${light}, ${dark}))`;
}
