const MAX_WATCH_ROUNDS = 50;

/**
 * Bounds how many rounds of watches a renderer runs back to back. A round is the set of watches that run for one state; an action of theirs can change a watched value, and the round that follows begins before any timer or input event is handled, so watches that never come to rest would freeze the page. The function returned is given whatever identifies the round and answers whether the watches of that round may run; once a timer has run, counting begins again from zero.
 */
export function createWatchLimit(): (round: unknown) => boolean {
  let rounds = 0;
  let counted: unknown;
  return (round) => {
    if (round !== counted) {
      if (rounds === 0) {
        setTimeout(() => {
          rounds = 0;
          counted = undefined;
        });
      }
      counted = round;
      rounds += 1;
    }
    return rounds <= MAX_WATCH_ROUNDS;
  };
}

export const watchLimitError = (id: string, path: string) =>
  new Error(
    `The watch of "${id}" on "${path}" was stopped after ${MAX_WATCH_ROUNDS} rounds of watches in a row`,
  );
