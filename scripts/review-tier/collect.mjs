import { diffApiSurface, diffExportsMap } from "../diff-api-surface.mjs";
import { sectionText } from "../lib/review-tier-advice.mjs";
import { latestReviews } from "../lib/review-tier-requirements.mjs";
import {
  coverageAdvice,
  isCoverageConfig,
} from "../review-coverage-advice.mjs";
import {
  countAuthorOpenPullRequests,
  readDecisionIssue,
  readPullRequest,
  repositoryParts,
} from "./github.mjs";
import { attributedLabels } from "./labels.mjs";

function withoutHtmlComments(text) {
  let result = text;
  for (
    let start = result.indexOf("<!--");
    start !== -1;
    start = result.indexOf("<!--")
  ) {
    const end = result.indexOf("-->", start + 4);
    result =
      end === -1
        ? result.slice(0, start)
        : result.slice(0, start) + result.slice(end + 3);
  }
  return result;
}

const changedFile = (file) => ({
  path: file.filename,
  status: ["added", "removed", "renamed"].includes(file.status)
    ? file.status
    : "modified",
  additions: file.additions,
  deletions: file.deletions,
  previousPath: file.previous_filename ?? null,
  patch: file.patch ?? null,
});

const packageManifest = /^(?:packages|oss)\/[^/]+\/package\.json$/;

// GitHub's compare response lists at most 300 files and 250 commits.
const compareFileLimit = 300;

// Compares each distinct commit a reviewer last approved, other than the head,
// with the head once. A failed compare is recorded as null so the approval
// stays stale.
async function compareApprovals(client, repo, head, reviews) {
  const shas = new Set();
  for (const review of latestReviews(reviews).values()) {
    if (
      review.state === "APPROVED" &&
      review.commitSha !== null &&
      review.commitSha !== head
    ) {
      shas.add(review.commitSha);
    }
  }
  const comparisons = {};
  for (const sha of shas) {
    try {
      const { data } = await client.rest(
        "GET",
        `${repo}/compare/${encodeURIComponent(sha)}...${encodeURIComponent(head)}`,
      );
      const files = data.files ?? [];
      comparisons[sha] = {
        ahead: data.status === "ahead",
        complete:
          Array.isArray(data.files) &&
          files.length < compareFileLimit &&
          Number.isInteger(data.total_commits) &&
          data.total_commits <= (data.commits?.length ?? 0),
        files: files.map(changedFile),
      };
    } catch {
      comparisons[sha] = null;
    }
  }
  return comparisons;
}

export async function gatherPullRequest(
  client,
  policy,
  number,
  { now = new Date(), people } = {},
) {
  const startedAt = now.toISOString();
  const { repo } = repositoryParts(policy);
  const { node, reviews, commits } = await readPullRequest(
    client,
    policy,
    number,
  );
  const author = node.author?.login ?? null;
  const labels = attributedLabels(node, node.labeledEvents.nodes);
  const readyForReviewAt =
    node.readyEvents.nodes.map(({ createdAt }) => createdAt).at(-1) ??
    node.createdAt;
  const withPullRequests = (issue, closing) => ({
    number: issue.number,
    repository: issue.repository.nameWithOwner,
    closing,
    pullRequests: issue.closedByPullRequestsReferences.nodes.map((other) => ({
      number: other.number,
      state: other.state,
      repository: other.repository.nameWithOwner,
    })),
  });
  const adviceIssues = node.closingIssuesReferences.nodes.map((issue) =>
    withPullRequests(issue, true),
  );
  // Decision labels live on this repository's issues, so a closing issue in
  // another repository is never looked up here by its bare number.
  const decisionNumbers = new Set(
    adviceIssues
      .filter((issue) => issue.repository === policy.repository)
      .map((issue) => issue.number),
  );
  const closingNumbers = new Set(decisionNumbers);
  const body = withoutHtmlComments(node.body);
  for (const match of (sectionText(body, "Decision") ?? "").matchAll(
    /#(\d+)\b/g,
  ))
    decisionNumbers.add(Number(match[1]));
  const linkedIssues = [];
  for (const issueNumber of decisionNumbers) {
    const issue = await readDecisionIssue(client, policy, issueNumber);
    if (!issue) continue;
    linkedIssues.push({ number: issueNumber, labels: attributedLabels(issue) });
    if (!closingNumbers.has(issueNumber))
      adviceIssues.push(withPullRequests(issue, false));
  }

  const files = (await client.paginate(`${repo}/pulls/${number}/files`)).map(
    changedFile,
  );
  const comparison = await client.rest(
    "GET",
    `${repo}/compare/${node.baseRefOid}...${node.headRefOid}`,
  );
  const mergeBase = comparison.data.merge_base_commit.sha;
  const coverageNotices = [];
  const apiSurface = [];
  const manifests = [];
  const invalidManifests = [];
  const exportsDiffs = [];
  const paths = new Set(
    files.flatMap((file) =>
      file.status === "renamed" && file.previousPath
        ? [file.path, file.previousPath]
        : [file.path],
    ),
  );
  // A renamed coverage config or a renamed manifest outside `packages/*` and `oss/*` is
  // compared with its previous path. A renamed package manifest stays a new
  // package.
  const renameKind = (file) =>
    isCoverageConfig(file)
      ? "coverage"
      : /(^|\/)package\.json$/.test(file) && !packageManifest.test(file)
        ? "manifest"
        : undefined;
  for (const file of paths) {
    const isSurface = /^api-surface\/[^/]+\.ts$/.test(file);
    const isCoverage = isCoverageConfig(file);
    const kind = renameKind(file);
    if (
      kind &&
      !files.some((changed) => changed.path === file) &&
      files.some(
        (changed) =>
          changed.status === "renamed" &&
          changed.previousPath === file &&
          renameKind(changed.path) === kind,
      )
    )
      continue;
    const renamed =
      kind &&
      files.find(
        (changed) =>
          changed.status === "renamed" &&
          changed.path === file &&
          renameKind(changed.previousPath) === kind,
      );
    if (!isSurface && !isCoverage && !/(^|\/)package\.json$/.test(file))
      continue;
    const contents = `${repo}/contents/${file.split("/").map(encodeURIComponent).join("/")}`;
    const baseContents = renamed
      ? `${repo}/contents/${renamed.previousPath.split("/").map(encodeURIComponent).join("/")}`
      : contents;
    const baseText = await client.raw(
      `${baseContents}?ref=${encodeURIComponent(mergeBase)}`,
    );
    const headText = await client.raw(
      `${contents}?ref=${encodeURIComponent(node.headRefOid)}`,
    );
    if (isCoverage) {
      coverageNotices.push(
        ...coverageAdvice({ path: file, base: baseText, head: headText }),
      );
    } else if (isSurface) {
      apiSurface.push({ file, diff: diffApiSurface(baseText, headText) });
    } else {
      let base;
      let head;
      try {
        base = baseText === null ? null : JSON.parse(baseText);
        head = headText === null ? null : JSON.parse(headText);
      } catch {
        invalidManifests.push(file);
        manifests.push({ path: file, base: null, head: null });
        continue;
      }
      manifests.push({ path: file, base, head });
      if (!packageManifest.test(file)) continue;
      const diff = diffExportsMap(base?.exports, head?.exports);
      if (diff.added.length || diff.removed.length || diff.changed.length) {
        exportsDiffs.push({ path: file, diff });
      }
    }
  }

  const reviewInputs = reviews.map((review) => ({
    author: review.author?.login ?? null,
    isBot: review.author?.__typename === "Bot",
    state: review.state,
    submittedAt: review.submittedAt,
    commitSha: review.commit?.oid ?? null,
  }));
  const comparisons = await compareApprovals(
    client,
    repo,
    node.headRefOid,
    reviewInputs,
  );

  const { admins, teams } = people ?? (await gatherPeople(client, policy));
  let authorHasWriteAccess = false;
  let openPullRequestCount = 0;
  if (author !== null) {
    try {
      const permission = await client.rest(
        "GET",
        `${repo}/collaborators/${encodeURIComponent(author)}/permission`,
      );
      authorHasWriteAccess = ["admin", "maintain", "write"].includes(
        permission.data.permission,
      );
    } catch (error) {
      if (error.status !== 404) throw error;
    }
    openPullRequestCount = await countAuthorOpenPullRequests(
      client,
      policy,
      author,
    );
  }
  return {
    startedAt,
    pr: {
      number,
      title: node.title,
      author,
      isDraft: node.isDraft,
      state: node.state,
      headSha: node.headRefOid,
      updatedAt: node.updatedAt,
    },
    adviceInput: {
      number,
      title: node.title,
      body,
      authorIsBot: node.author?.__typename === "Bot",
      hasLinkedIssue: linkedIssues.length > 0,
      linkedIssues: adviceIssues,
      coverageNotices,
    },
    signalsInput: {
      title: node.title,
      labels: labels.map(({ name: label }) => label),
      files,
      changedFiles: node.changedFiles ?? null,
      apiSurface,
      manifests,
      invalidManifests,
      exportsDiffs,
    },
    people: {
      author,
      authorHasWriteAccess,
      headSha: node.headRefOid,
      commits: commits.map(({ commit }) => ({
        sha: commit.oid,
        author: commit.author?.user?.login ?? null,
        committer: commit.committer?.user?.login ?? null,
      })),
      reviews: reviewInputs,
      comparisons,
      labels,
      linkedIssues,
      readyForReviewAt,
      now: now.toISOString(),
      openPullRequestCount,
      admins,
      teams,
    },
  };
}

export async function gatherPeople(client, policy) {
  const [owner] = policy.repository.split("/");
  let admins;
  try {
    admins = (await client.paginate(`/orgs/${owner}/members?role=admin`)).map(
      ({ login }) => login,
    );
  } catch (error) {
    if (error.status !== 404) throw error;
    admins = [];
    console.warn(
      `Organization ${owner} does not exist; counting owners as empty.`,
    );
  }
  const teamSlugs = new Set([
    policy.teams.maintainers,
    policy.teams.reviewers,
    ...policy.areas.map(({ ownerTeam }) => ownerTeam),
  ]);
  const teams = {};
  for (const slug of teamSlugs) {
    try {
      teams[slug] = (
        await client.paginate(
          `/orgs/${owner}/teams/${encodeURIComponent(slug)}/members`,
        )
      ).map(({ login }) => login);
    } catch (error) {
      if (error.status !== 404) throw error;
      teams[slug] = [];
      console.warn(`Team ${slug} does not exist; counting it as empty.`);
    }
  }
  return { admins, teams };
}
