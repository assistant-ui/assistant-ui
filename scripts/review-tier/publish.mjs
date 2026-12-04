import { marker, renderComment, statusLine } from "./comment.mjs";
import { syncTierLabels } from "./labels.mjs";

export async function publish(
  client,
  policy,
  {
    number,
    headSha,
    checkSha,
    evaluation,
    startedAt = new Date().toISOString(),
    labelsAndComment = true,
    mergeGroup = false,
  },
) {
  const repo = `/repos/${policy.repository}`;
  const body = renderComment(evaluation, policy);
  const { tier } = evaluation.tierResult;
  const ready = evaluation.conclusion === "success";
  const targetSha = checkSha ?? headSha;
  const inProgress =
    policy.reviewTierCheck.mode === "enforce" &&
    evaluation.conclusion === "action_required" &&
    !mergeGroup;
  const check = {
    name: policy.reviewTierCheck.name,
    external_id: startedAt,
    status: inProgress ? "in_progress" : "completed",
    ...(inProgress
      ? {}
      : {
          conclusion:
            policy.reviewTierCheck.mode === "shadow" && !ready
              ? "neutral"
              : evaluation.conclusion,
        }),
    output: {
      title: statusLine(evaluation, policy),
      summary: body.slice(marker.length + 1),
    },
  };
  const { data } = await client.rest(
    "GET",
    `${repo}/commits/${encodeURIComponent(targetSha)}/check-runs?check_name=${encodeURIComponent(policy.reviewTierCheck.name)}&filter=latest`,
  );
  const latest = data.check_runs.find(
    (run) =>
      policy.reviewTierCheck.integrationId === null ||
      run.app?.id === policy.reviewTierCheck.integrationId,
  );
  if (
    Date.parse(latest?.external_id || latest?.started_at) >
    Date.parse(startedAt)
  )
    return;
  const open = latest?.status === "in_progress";
  const refresh =
    inProgress &&
    open &&
    Date.parse(startedAt) - Date.parse(latest.started_at) >
      7 * 24 * 60 * 60 * 1000;
  if (
    refresh ||
    latest?.status !== check.status ||
    (latest?.conclusion ?? null) !== (check.conclusion ?? null) ||
    latest.output?.title !== check.output.title ||
    latest.output?.summary !== check.output.summary
  ) {
    const run = {
      ...check,
      ...(inProgress ? {} : { completed_at: new Date().toISOString() }),
    };
    // Updating an open run in place keeps one incomplete run per head; a run open for 7 days is closed as action_required, never passing, and replaced before GitHub marks it stale at 14.
    if (open && !refresh) {
      await client.rest("PATCH", `${repo}/check-runs/${latest.id}`, run);
    } else {
      if (refresh) {
        await client.rest("PATCH", `${repo}/check-runs/${latest.id}`, {
          status: "completed",
          conclusion: "action_required",
          completed_at: new Date().toISOString(),
        });
      }
      await client.rest("POST", `${repo}/check-runs`, {
        ...run,
        head_sha: targetSha,
        started_at: startedAt,
      });
    }
  }
  if (!labelsAndComment) return;
  await syncTierLabels(client, repo, number, policy, tier);
  const comments = await client.paginate(`${repo}/issues/${number}/comments`);
  const sticky = comments.find(
    (comment) =>
      comment.user?.type === "Bot" && comment.body?.startsWith(marker),
  );
  if (!sticky) {
    await client.rest("POST", `${repo}/issues/${number}/comments`, { body });
  } else if (sticky.body !== body) {
    await client.rest("PATCH", `${repo}/issues/comments/${sticky.id}`, {
      body,
    });
  }
}
