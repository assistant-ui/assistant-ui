import { advise } from "../lib/review-tier-advice.mjs";
import { evaluateRequirements } from "../lib/review-tier-requirements.mjs";
import { computeTier } from "../lib/review-tier-signals.mjs";

export function evaluatePullRequest(gathered, policy) {
  const tierResult = computeTier(gathered.signalsInput, policy);
  const { tier, areas, ownedPackages, failures } = tierResult;
  const requirementResult = evaluateRequirements(
    { ...gathered.people, tier, areas, ownedPackages, failures },
    policy,
  );
  return {
    tierResult,
    requirementResult,
    advice: advise(gathered.adviceInput, policy),
    context: {
      headSha: gathered.pr.headSha,
      readyForReviewAt: gathered.people.readyForReviewAt,
    },
    conclusion:
      requirementResult.status === "pending"
        ? "action_required"
        : requirementResult.status,
  };
}
