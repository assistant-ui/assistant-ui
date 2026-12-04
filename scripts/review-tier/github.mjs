const issuePullRequestsFields = `number repository { nameWithOwner }
  closedByPullRequestsReferences(first: 10, includeClosedPrs: true) {
    nodes { number state repository { nameWithOwner } }
  }`;

const pullRequestQuery = `query ReviewTierPullRequest($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      title body isDraft state headRefOid baseRefOid createdAt updatedAt
      changedFiles
      author { login __typename }
      labels(first: 100) { nodes { name } }
      labeledEvents: timelineItems(itemTypes: [LABELED_EVENT], last: 100) {
        nodes {
          ... on LabeledEvent { label { name } actor { login } createdAt }
        }
      }
      readyEvents: timelineItems(itemTypes: [READY_FOR_REVIEW_EVENT], last: 1) {
        nodes { ... on ReadyForReviewEvent { createdAt } }
      }
      reviews(first: 100) {
        nodes { author { login __typename } state submittedAt commit { oid } }
        pageInfo { hasNextPage endCursor }
      }
      commits(first: 100) {
        nodes { commit { oid author { user { login } } committer { user { login } } } }
        pageInfo { hasNextPage endCursor }
      }
      closingIssuesReferences(first: 10) { nodes { ${issuePullRequestsFields} } }
    }
  }
}`;

const pullRequestStateQuery = `query ReviewTierPullRequestState($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) { updatedAt headRefOid }
  }
}`;

// Relayed events carry only a pull request number; whether the pull request closed or became a draft comes from the API, never from the untrusted relay.
const relayedPullRequestQuery = `query ReviewTierRelayedPullRequest($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) { state isDraft author { login } }
  }
}`;

const reviewsQuery = `query ReviewTierReviews($owner: String!, $name: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      reviews(first: 100, after: $after) {
        nodes { author { login __typename } state submittedAt commit { oid } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
}`;

const commitsQuery = `query ReviewTierCommits($owner: String!, $name: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      commits(first: 100, after: $after) {
        nodes { commit { oid author { user { login } } committer { user { login } } } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
}`;

const decisionQuery = `query ReviewTierDecision($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      ${issuePullRequestsFields}
      labels(first: 100) { nodes { name } }
      timelineItems(itemTypes: [LABELED_EVENT], last: 100) {
        nodes { ... on LabeledEvent { label { name } actor { login } createdAt } }
      }
    }
  }
}`;

const openPullRequestsQuery = `query ReviewTierOpenPullRequests($owner: String!, $name: String!, $after: String, $labels: [String!]) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: OPEN, first: 100, after: $after, labels: $labels) {
      nodes { number isDraft }
      pageInfo { hasNextPage endCursor }
    }
  }
}`;

const openPullRequestAuthorsQuery = `query ReviewTierOpenPullRequestAuthors($owner: String!, $name: String!, $after: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: OPEN, first: 100, after: $after) {
      nodes { number isDraft author { login } }
      pageInfo { hasNextPage endCursor }
    }
  }
}`;

const authorPullRequestsQuery = `query ReviewTierAuthorPullRequests($query: String!, $after: String) {
  search(query: $query, type: ISSUE, first: 100, after: $after) {
    nodes { ... on PullRequest { number } }
    pageInfo { hasNextPage endCursor }
  }
}`;

const authorCountQuery = `query ReviewTierAuthorCount($query: String!) {
  search(query: $query, type: ISSUE) { issueCount }
}`;

export function repositoryParts(policy) {
  const [owner, name] = policy.repository.split("/");
  return { owner, name, repo: `/repos/${policy.repository}` };
}

export async function readPullRequest(client, policy, number) {
  const { owner, name } = repositoryParts(policy);
  const data = await client.graphql(pullRequestQuery, { owner, name, number });
  const node = data.repository.pullRequest;
  if (!node) throw new Error(`Pull request #${number} was not found.`);
  async function allNodes(connection, query, key) {
    const nodes = [...connection.nodes];
    while (connection.pageInfo?.hasNextPage) {
      const page = await client.graphql(query, {
        owner,
        name,
        number,
        after: connection.pageInfo.endCursor,
      });
      connection = page.repository.pullRequest[key];
      nodes.push(...connection.nodes);
    }
    return nodes;
  }
  const reviews = await allNodes(node.reviews, reviewsQuery, "reviews");
  const commits = await allNodes(node.commits, commitsQuery, "commits");
  return { node, reviews, commits };
}

export async function readDecisionIssue(client, policy, number) {
  const { owner, name } = repositoryParts(policy);
  let result;
  try {
    result = await client.graphql(decisionQuery, { owner, name, number });
  } catch (error) {
    if (
      Array.isArray(error.types) &&
      error.types.length > 0 &&
      error.types.every((type) => type === "NOT_FOUND")
    )
      return null;
    throw error;
  }
  return result.repository.issue ?? null;
}

export async function countAuthorOpenPullRequests(client, policy, author) {
  const search = await client.graphql(authorCountQuery, {
    query: `repo:${policy.repository} is:pr is:open draft:false author:${author}`,
  });
  return search.search.issueCount;
}

export async function readPullRequestState(client, policy, number) {
  const { owner, name } = repositoryParts(policy);
  return (await client.graphql(pullRequestStateQuery, { owner, name, number }))
    .repository.pullRequest;
}

export async function readRelayedPullRequest(client, policy, number) {
  const { owner, name } = repositoryParts(policy);
  return (
    await client.graphql(relayedPullRequestQuery, { owner, name, number })
  ).repository.pullRequest;
}

export async function readOpenPullRequests(client, policy, after, labels) {
  const { owner, name } = repositoryParts(policy);
  return (
    await client.graphql(openPullRequestsQuery, { owner, name, after, labels })
  ).repository.pullRequests;
}

export async function readOpenPullRequestAuthors(client, policy, after) {
  const { owner, name } = repositoryParts(policy);
  return (
    await client.graphql(openPullRequestAuthorsQuery, { owner, name, after })
  ).repository.pullRequests;
}

export async function readAuthorPullRequests(client, policy, author, after) {
  return (
    await client.graphql(authorPullRequestsQuery, {
      query: `repo:${policy.repository} is:pr is:open draft:false author:${author}`,
      after,
    })
  ).search;
}
