export const getDataRenderer = <TRender>(
  registry:
    | {
        readonly renderers: Readonly<Record<string, readonly TRender[]>>;
        readonly fallbacks: readonly TRender[];
      }
    | undefined,
  name: string,
  inlineFallback?: TRender,
): TRender | undefined => {
  const named = registry?.renderers[name]?.[0];
  if (named) return named;
  return registry?.fallbacks[0] ?? inlineFallback;
};
