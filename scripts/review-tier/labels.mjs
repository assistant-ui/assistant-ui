import { tierLabel } from "../lib/review-policy.mjs";

export function attributedLabels(node, events = node.timelineItems.nodes) {
  const latest = new Map();
  for (const event of events) {
    if (!event.label) continue;
    const previous = latest.get(event.label.name);
    if (
      !previous ||
      Date.parse(event.createdAt) >= Date.parse(previous.createdAt)
    ) {
      latest.set(event.label.name, event);
    }
  }
  return node.labels.nodes.map(({ name }) => ({
    name,
    addedBy: latest.get(name)?.actor?.login ?? null,
  }));
}

export async function syncTierLabels(client, repo, number, policy, tier) {
  const label = tierLabel(policy, tier);
  const labels = await client.paginate(`${repo}/issues/${number}/labels`);
  if (!labels.some(({ name }) => name === label)) {
    await client.rest("POST", `${repo}/issues/${number}/labels`, {
      labels: [label],
    });
  }
  for (const { name } of labels) {
    if (name.startsWith(policy.labels.tierPrefix) && name !== label) {
      await client.rest(
        "DELETE",
        `${repo}/issues/${number}/labels/${encodeURIComponent(name)}`,
      );
    }
  }
}
