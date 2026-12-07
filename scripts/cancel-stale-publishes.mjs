export async function cancelStalePublishes({ github, context, core }) {
  const owner = context.repo.owner;
  const repo = context.repo.repo;
  const currentRunId = context.runId;
  const currentRunNumber = context.runNumber;
  const defaultBranch = (process.env.DEFAULT_BRANCH || "").trim();
  const workflowRef = process.env.GITHUB_WORKFLOW_REF || "";

  const workflowPathMatch = workflowRef.match(/^[^/]+\/[^/]+\/(.+)@/);
  const workflowPath = workflowPathMatch?.[1] ?? "";
  const workflowId = workflowPath.split("/").pop() || "";

  let runs = [];

  if (workflowId) {
    runs = await github.paginate(github.rest.actions.listWorkflowRuns, {
      owner,
      repo,
      workflow_id: workflowId,
      per_page: 100,
    });
  } else {
    core.warning(
      "Unable to resolve workflow filename; using repository-wide workflow run list",
    );
    runs = await github.paginate(github.rest.actions.listWorkflowRunsForRepo, {
      owner,
      repo,
      per_page: 100,
    });
  }

  const candidates = runs.filter((run) => {
    if (run.id === currentRunId) return false;
    if (run.run_number >= currentRunNumber) return false;
    if (run.status === "completed") return false;
    if (workflowPath && run.path !== workflowPath) return false;
    if (defaultBranch && run.head_branch && run.head_branch !== defaultBranch) {
      return false;
    }
    if (
      run.event !== "repository_dispatch" &&
      run.event !== "workflow_dispatch"
    ) {
      return false;
    }

    return true;
  });

  let canceledCount = 0;

  for (const run of candidates) {
    const jobs = await github.paginate(
      github.rest.actions.listJobsForWorkflowRun,
      {
        owner,
        repo,
        run_id: run.id,
        per_page: 100,
      },
    );

    const publishJob = jobs.find((job) => job.name === "Publish to npm");

    // Once publish has run, an open run is either publishing or
    // deploying the registry and checkout worker for that release.
    if (
      publishJob?.status === "in_progress" ||
      publishJob?.status === "completed"
    ) {
      core.info(
        `Keeping run ${run.id} because Publish to npm is ${publishJob.status}`,
      );
      continue;
    }

    try {
      await github.rest.actions.cancelWorkflowRun({
        owner,
        repo,
        run_id: run.id,
      });
      canceledCount += 1;
      core.info(`Canceled stale pending run ${run.id}`);
    } catch (error) {
      core.warning(`Unable to cancel run ${run.id}: ${error.message}`);
    }
  }

  core.info(`Canceled ${canceledCount} stale pending run(s)`);
}
