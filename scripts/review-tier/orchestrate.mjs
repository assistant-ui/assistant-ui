import { readFileSync } from "node:fs";
import path from "node:path";
import { createGitHubClient } from "../lib/review-github-client.mjs";
import { loadReviewPolicy, tierLabel } from "../lib/review-policy.mjs";
import { hasOption, optionValues } from "../lib/script-options.mjs";
import { gatherPeople, gatherPullRequest } from "./collect.mjs";
import { evaluatePullRequest } from "./evaluate.mjs";
import {
  readAuthorPullRequests,
  readOpenPullRequestAuthors,
  readOpenPullRequests,
  readPullRequestState,
  readRelayedPullRequest,
} from "./github.mjs";
import { publish } from "./publish.mjs";

export const dailySweepCron = "0 4 * * *";

function pullRequestNumber(value) {
  if (
    !/^\d+$/.test(String(value)) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < 1
  ) {
    throw new Error(
      "Pull request number must contain only digits and be a positive safe integer.",
    );
  }
  return Number(value);
}

async function cappedAuthorPullRequests(client, policy, people) {
  const maintainers = new Set([
    ...people.admins,
    ...(people.teams[policy.teams.maintainers] ?? []),
  ]);
  // Write access is not known without a request per author, so the lower cap selects a superset; evaluation applies the author's real cap.
  const cap = Math.min(
    policy.openPullRequestCap.withWriteAccess,
    policy.openPullRequestCap.withoutWriteAccess,
  );
  const byAuthor = new Map();
  let after = null;
  do {
    const connection = await readOpenPullRequestAuthors(client, policy, after);
    for (const node of connection.nodes) {
      const author = node.author?.login;
      if (node.isDraft || !author || maintainers.has(author)) continue;
      byAuthor.set(author, [...(byAuthor.get(author) ?? []), node.number]);
    }
    after = connection.pageInfo.hasNextPage
      ? connection.pageInfo.endCursor
      : null;
  } while (after !== null);
  return [...byAuthor.values()]
    .filter((authorNumbers) => authorNumbers.length >= cap)
    .flat();
}

export async function main({
  args = process.argv.slice(2),
  env = process.env,
  client,
  policy = loadReviewPolicy(path.resolve(import.meta.dirname, "..", "..")),
  readFile = readFileSync,
  now,
} = {}) {
  const values = optionValues(args, "--pr");
  if (values.length > 1) throw new Error("--pr may be specified only once.");
  let numbers = [];
  let labels = null;
  let listOpen = false;
  let capSweep = false;
  let checkSha;
  let mergeGroup = false;
  let siblingAuthor = null;
  let excludedNumber;
  let relayedNumber;
  if (values.length) {
    numbers = [pullRequestNumber(values[0])];
  } else {
    const event = env.GITHUB_EVENT_PATH
      ? JSON.parse(readFile(env.GITHUB_EVENT_PATH, "utf8"))
      : {};
    switch (env.GITHUB_EVENT_NAME) {
      case "merge_group": {
        const match =
          /^refs\/heads\/gh-readonly-queue\/.+\/pr-(\d+)-[a-f\d]+$/i.exec(
            event.merge_group.head_ref,
          );
        if (!match)
          throw new Error(
            "Merge group ref does not contain a pull request number.",
          );
        numbers = [pullRequestNumber(match[1])];
        checkSha = event.merge_group.head_sha;
        if (!checkSha) throw new Error("Merge group head SHA is required.");
        mergeGroup = true;
        break;
      }
      case "issues":
        if (event.label?.name !== policy.labels.decisionAccepted) return 0;
        labels = [tierLabel(policy, 3)];
        listOpen = true;
        break;
      case "workflow_run":
        relayedNumber = pullRequestNumber(
          readFile(
            env.REVIEW_TIER_RELAY_FILE ?? "review-tier-pr/number",
            "utf8",
          ).trim(),
        );
        break;
      case "workflow_dispatch":
        if (event.inputs?.pr) {
          numbers = [pullRequestNumber(event.inputs.pr)];
          break;
        }
        listOpen = true;
        break;
      case "schedule":
        if (event.schedule !== dailySweepCron) {
          labels = [tierLabel(policy, 2), tierLabel(policy, 3)];
          capSweep = true;
        }
        listOpen = true;
        break;
      default:
        return 0;
    }
  }
  if (!client) {
    if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is required.");
    client = createGitHubClient({ token: env.GITHUB_TOKEN });
  }
  if (relayedNumber !== undefined) {
    const relayed = await readRelayedPullRequest(client, policy, relayedNumber);
    if (!relayed) return 0;
    if (relayed.state === "OPEN" && !relayed.isDraft) {
      numbers = [relayedNumber];
    } else {
      // A closed or drafted pull request no longer counts toward its author's open work, so their other pull requests are re-evaluated instead.
      siblingAuthor = relayed.author?.login ?? null;
      if (siblingAuthor === null) return 0;
      excludedNumber = relayedNumber;
    }
  }
  let people;
  if (siblingAuthor !== null) {
    people = await gatherPeople(client, policy);
    if (
      people.admins.includes(siblingAuthor) ||
      (people.teams[policy.teams.maintainers] ?? []).includes(siblingAuthor)
    )
      return 0;
    let after = null;
    do {
      const connection = await readAuthorPullRequests(
        client,
        policy,
        siblingAuthor,
        after,
      );
      numbers.push(
        ...connection.nodes
          .filter((node) => node.number && node.number !== excludedNumber)
          .map(({ number }) => number),
      );
      after = connection.pageInfo.hasNextPage
        ? connection.pageInfo.endCursor
        : null;
    } while (after !== null);
  }
  if (listOpen) {
    let after = null;
    do {
      const connection = await readOpenPullRequests(
        client,
        policy,
        after,
        labels,
      );
      numbers.push(
        ...connection.nodes
          .filter((node) => !node.isDraft)
          .map(({ number }) => number),
      );
      after = connection.pageInfo.hasNextPage
        ? connection.pageInfo.endCursor
        : null;
    } while (after !== null);
  }
  let exitCode = 0;
  if (capSweep) {
    // GitHub skips the relay's pull_request workflow on a conflicted pull request, so a cap change there reaches its author's siblings only through this sweep; an author who falls below the lower cap within one window waits for the daily sweep.
    try {
      people ??= await gatherPeople(client, policy);
      numbers.push(...(await cappedAuthorPullRequests(client, policy, people)));
    } catch (error) {
      console.error(`Open pull request cap sweep: ${error.message}`);
      exitCode = 1;
    }
  }
  for (const number of new Set(numbers)) {
    try {
      people ??= await gatherPeople(client, policy);
      let gatheredAt = now ?? new Date();
      for (let attempt = 0; attempt < 3; attempt++) {
        const gathered = await gatherPullRequest(client, policy, number, {
          now: gatheredAt,
          people,
        });
        if (gathered.pr.isDraft && !mergeGroup) break;
        const evaluation = evaluatePullRequest(gathered, policy);
        if (hasOption(args, "--dry-run")) {
          console.log(JSON.stringify(evaluation, null, 2));
          break;
        }
        if (attempt < 2) {
          const current = await readPullRequestState(client, policy, number);
          if (
            current?.headRefOid !== gathered.pr.headSha ||
            (!mergeGroup && current?.updatedAt !== gathered.pr.updatedAt)
          ) {
            gatheredAt = new Date(
              Math.max(Date.now(), Date.parse(gathered.startedAt) + 1),
            );
            continue;
          }
        }
        await publish(client, policy, {
          number,
          headSha: gathered.pr.headSha,
          checkSha,
          evaluation,
          startedAt: gathered.startedAt,
          labelsAndComment: !mergeGroup,
          mergeGroup,
        });
        break;
      }
    } catch (error) {
      console.error(`Pull request #${number}: ${error.message}`);
      exitCode = 1;
    }
  }
  return exitCode;
}
