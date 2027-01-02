export async function resolveReleaseSha({ github, context, core }) {
  const dispatchReleaseShaRaw = context.payload?.client_payload?.releaseSha;
  const manualReleaseShaRaw = context.payload?.inputs?.releaseSha;
  const payloadDefaultBranchRaw = context.payload?.repository?.default_branch;
  const dispatchReleaseSha =
    typeof dispatchReleaseShaRaw === "string"
      ? dispatchReleaseShaRaw.trim()
      : "";
  const manualReleaseSha =
    typeof manualReleaseShaRaw === "string" ? manualReleaseShaRaw.trim() : "";
  const payloadDefaultBranch =
    typeof payloadDefaultBranchRaw === "string"
      ? payloadDefaultBranchRaw.trim()
      : "";

  let releaseSha = dispatchReleaseSha || manualReleaseSha;
  if (!releaseSha && context.eventName === "push") releaseSha = context.sha;
  let defaultBranch = payloadDefaultBranch;

  if (!defaultBranch) {
    const repoInfo = await github.rest.repos.get(context.repo);
    defaultBranch = repoInfo.data.default_branch;
  }

  if (!defaultBranch) {
    core.setFailed("Unable to determine repository default branch");
    return;
  }

  if (!releaseSha) {
    if (context.eventName === "repository_dispatch") {
      core.setFailed("repository_dispatch payload is missing releaseSha");
      return;
    }

    const ref = await github.rest.git.getRef({
      ...context.repo,
      ref: `heads/${defaultBranch}`,
    });

    releaseSha = ref.data.object.sha;
    core.info(
      `No release SHA provided; using ${defaultBranch} HEAD ${releaseSha}`,
    );
  }

  if (!/^[0-9a-f]{40}$/i.test(releaseSha)) {
    core.setFailed(
      `releaseSha must be a full 40-character commit SHA: ${releaseSha}`,
    );
    return;
  }

  core.setOutput("value", releaseSha);
  core.setOutput("default_branch", defaultBranch);
}
