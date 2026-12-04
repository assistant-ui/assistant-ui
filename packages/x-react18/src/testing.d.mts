export function createSettleOutsideAct(
  act: (callback: () => Promise<void>) => unknown,
  waitFor: (callback: () => Promise<void>) => unknown,
): <T>(task: () => Promise<T>) => Promise<T>;

type Family = { current: unknown };
type RendererInternals = {
  setRefreshHandler: (resolve: (type: unknown) => Family | undefined) => void;
  scheduleRefresh: (
    root: unknown,
    update: { staleFamilies: Set<Family>; updatedFamilies: Set<Family> },
  ) => void;
};

export function installFastRefresh(vi: {
  stubGlobal: (name: string, value: unknown) => unknown;
}): {
  rendererState: { current: RendererInternals | undefined };
  fiberRoots: Set<unknown>;
  scheduleRefresh(before: unknown, after: unknown): void;
  scheduleRefresh<T>(
    before: unknown,
    after: unknown,
    act: (callback: () => Promise<void>) => T,
  ): T;
};

export function createRefreshRenderer<Node, ActResult>(
  createRoot: (container: HTMLDivElement) => {
    render: (element: Node) => void;
    unmount: () => void;
  },
  act: (callback: () => void) => ActResult,
): {
  render: (element: Node) => {
    rerender: (next: Node) => ActResult;
    unmount: () => void;
  };
  cleanup: () => void;
};
