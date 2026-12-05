import { renderText } from "../guide";
import type { Guide } from "../guide";
import { currentPlan, isAgentPresent, stepProgress } from "../protocol";
import type { Checkout } from "../protocol";
import { answerFields } from "../stream";

export const fail = (message: string): never => {
  process.stderr.write(`setup-agent: ${message}\n`);
  return process.exit(1);
};

export const print = (value: unknown) => {
  process.stdout.write(`${JSON.stringify(value)}\n`);
};

export const summary = (state: Checkout.State) => {
  const plan = currentPlan(state);
  return {
    status: state.status,
    agentConnected: isAgentPresent(state),
    products: state.products,
    instructions: state.instructions,
    plan:
      plan === undefined
        ? null
        : {
            revision: plan.revision,
            status: plan.status,
            ...(plan.feedback !== undefined && { feedback: plan.feedback }),
          },
    progress: stepProgress(state),
    steps: state.steps,
    inputs: state.inputs,
    log: state.log.slice(-20),
    pendingMessages: state.log.filter(
      (entry) => entry.role === "user" && entry.acknowledgedAt === undefined,
    ),
  };
};

/** What a wait prints when the user has not decided yet: the command to run again, now. */
export const stillWaiting = (target: string, next: string, guide: Guide) => ({
  ok: false,
  status: "waiting",
  waitingFor: target,
  next,
  message: renderText(guide, "wait.waiting"),
});

export const decided = (
  plan: Checkout.Plan | undefined,
  state: Checkout.State,
) => {
  if (state.status === "cancelled") return { ok: false, status: "cancelled" };
  if (plan === undefined) return fail("the plan disappeared");
  return plan.status === "approved"
    ? { ok: true, decision: "approve", revision: plan.revision }
    : {
        ok: true,
        decision: "revise",
        revision: plan.revision,
        feedback: plan.feedback ?? "",
      };
};

export const answered = (input: Checkout.Input) => ({
  ok: true,
  inputId: input.id,
  status: input.status,
  ...(input.answer !== undefined && answerFields(input, input.answer)),
});
