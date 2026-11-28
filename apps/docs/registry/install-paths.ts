const INSTALL_PATHS: readonly (readonly [string, string])[] = [
  ["elements", "@/components/assistant-ui/elements"],
  ["utils", "@/components/assistant-ui/utils"],
  ["icons", "@/components/icons"],
  ["ui", "@/components/ui"],
  ["hooks", "@/hooks"],
  ["lib", "@/lib"],
];

/** Rewrites registry imports to the paths the files have once installed. */
export function fixImport(content: string) {
  return content.replace(
    /@\/registry\/assistant-ui\/(elements|utils|icons|ui|hooks|lib)\//g,
    (match, folder: string) => {
      const installed = INSTALL_PATHS.find(([name]) => name === folder);
      return installed ? `${installed[1]}/` : match;
    },
  );
}
