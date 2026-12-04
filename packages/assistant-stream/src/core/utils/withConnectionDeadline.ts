const MAX_TIMER_DELAY_MS = 2_147_483_647;

export const withConnectionDeadline = async <T>(
  promise: Promise<T>,
  startedAt: number,
  timeoutMs: number | undefined,
  makeError: (timeoutMs: number) => Error,
): Promise<T> => {
  if (timeoutMs === undefined) return await promise;
  const remainingMs = timeoutMs - (Date.now() - startedAt);
  if (remainingMs <= 0) {
    void promise.catch(() => {});
    throw makeError(timeoutMs);
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        const schedule = (delay: number) => {
          timeout = setTimeout(
            () => {
              if (delay > MAX_TIMER_DELAY_MS) {
                const remaining = timeoutMs - (Date.now() - startedAt);
                if (remaining > 0) {
                  schedule(remaining);
                  return;
                }
              }
              reject(makeError(timeoutMs));
            },
            Math.min(delay, MAX_TIMER_DELAY_MS),
          );
        };
        schedule(remainingMs);
      }),
    ]);
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
};
