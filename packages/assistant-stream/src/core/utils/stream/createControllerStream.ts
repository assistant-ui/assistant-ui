export const createControllerStreamPair = <TChunk, TController>(
  makeController: (
    controller: ReadableStreamDefaultController<TChunk>,
  ) => TController,
  onCancel?: (
    controller: TController,
    reason: unknown,
  ) => void | PromiseLike<void>,
) => {
  let controller!: TController;
  const stream = new ReadableStream<TChunk>({
    start(streamController) {
      controller = makeController(streamController);
    },
    cancel(reason) {
      return onCancel?.(controller, reason);
    },
  });

  return [stream, controller] as const;
};
