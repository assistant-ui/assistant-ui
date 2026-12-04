export const isPathWithin = (
  parent: string,
  child: string,
  path: Pick<typeof import("node:path"), "relative" | "sep" | "isAbsolute">,
) => {
  const relative = path.relative(parent, child);
  return (
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
};
