/**
 * Runs a conversion whose output is thrown away, and reports whether anything
 * was lost with it. Only its `dropped` warnings are forwarded, because those
 * describe the tree the caller wrote, while any other code would describe
 * content never delivered. `convert` receives the scratch warning list and
 * isolates whatever other state its platform shares across a conversion.
 */
export const convertDiscarded = <Warning extends { readonly code: string }>(
  warnings: Warning[],
  convert: (scratch: Warning[]) => readonly unknown[],
): boolean => {
  const scratch: Warning[] = [];
  const produced = convert(scratch).length > 0;
  const lost = scratch.filter((warning) => warning.code === "dropped");
  warnings.push(...lost);
  return produced || lost.length > 0;
};
