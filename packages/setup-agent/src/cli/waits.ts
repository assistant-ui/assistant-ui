import type { CheckoutClient } from "../client";
import { isClosed } from "../protocol";
import type { Checkout } from "../protocol";
import { flagText } from "./args";
import type { Parsed } from "./args";
import { fail } from "./output";

/** Resolves once a setup is planning or installing, or as soon as it is closed: a link holds one setup, so no other one follows. */
export const waitForStart = (
  client: Pick<CheckoutClient, "state" | "subscribe">,
) =>
  new Promise<Checkout.Status>((resolve) => {
    const check = () => {
      const state = client.state;
      if (state === undefined) return;
      const started =
        state.status === "planning" || state.status === "installing";
      if (!started && !isClosed(state)) return;
      unsubscribe();
      resolve(state.status);
    };
    const unsubscribe = client.subscribe(check);
    check();
  });

export const waitForInput = (client: CheckoutClient, inputId: string) =>
  new Promise<Checkout.Input>((resolve) => {
    const check = () => {
      const state = client.state;
      const input = state?.inputs.find((candidate) => candidate.id === inputId);
      if (!input) return;
      if (input.status !== "open" || state?.status === "cancelled") {
        unsubscribe();
        resolve(input);
      }
    };
    const unsubscribe = client.subscribe(check);
    check();
  });

export const waitForPlan = (client: CheckoutClient, revision: number) =>
  new Promise<Checkout.Plan | undefined>((resolve) => {
    const check = () => {
      const state = client.state;
      const plan = state?.plans.find(
        (candidate) => candidate.revision === revision,
      );
      if (
        plan === undefined ||
        plan.status !== "proposed" ||
        state?.status === "cancelled"
      ) {
        unsubscribe();
        resolve(plan);
      }
    };
    const unsubscribe = client.subscribe(check);
    check();
  });

/** The seconds `--timeout` asks a wait to block for; 0 is no limit. */
export const waitSeconds = (flags: Parsed["flags"], fallback: number) => {
  const value = flagText(flags, "timeout");
  if (value === undefined) return fallback;
  const seconds = Number(value);
  if (!/^\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(seconds)) {
    return fail("--timeout takes a number of seconds, 0 for no limit");
  }
  return seconds;
};

export const TIMED_OUT = Symbol("timed out");

/** `promise`, or `TIMED_OUT` once `seconds` pass first; 0 waits as long as it takes. */
export const within = async <T>(
  promise: Promise<T>,
  seconds: number,
): Promise<T | typeof TIMED_OUT> => {
  if (seconds === 0) return promise;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<typeof TIMED_OUT>((resolve) => {
        timer = setTimeout(() => resolve(TIMED_OUT), seconds * 1000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};
