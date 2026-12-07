export const marker = "<!-- review-tier -->";

const tierNames = ["low risk", "package code", "contract", "decision"];
const signalLabels = {
  "decision-path": "decision path",
  "contract-area": "contract area",
  "contract-docs": "contract docs",
  "low-risk-path": "low risk path",
  "unowned-archive": "archive outside any area",
  "test-addition": "new test",
  "test-change": "test change",
  source: "package source",
  "new-package": "new package",
  deprecation: "new @deprecated",
  "ci-permissions": "workflow permissions, secrets or triggers",
  "behavior-change-label": "behavior-change label",
  "entry-point-added": "new entry point",
  "entry-point-removed": "removed entry point",
  "export-added": "new export",
  "export-removed": "removed export",
  "declaration-changed": "changed public type",
  "exports-map-changed": "changed exports map",
  "new-runtime-dependency": "new runtime dependency",
  "upstream-major": "upstream major",
  "manifest-contract-field": "manifest contract field",
  "lifecycle-script": "install or publish script",
  "dependency-source": "dependency from outside the registry",
  "cross-package-refactor": "refactor across packages",
  "no-files": "no changed files",
};
const requirementLabels = {
  approvals: "Approvals",
  decision: "Decision",
  window: "Waiting window",
  "size-cap": "Size",
  "unknown-type": "Title type",
  "refactor-changes-api": "Refactor claim",
  "refactor-changes-exports": "Refactor claim",
  "refactor-changes-assertions": "Refactor claim",
  "manifest-invalid": "Manifest",
  "files-incomplete": "Changed files",
  "open-pr-cap": "Open pull requests",
};
const ignoredLabels = {
  author: "author",
  bot: "bot",
  untrusted: "not a maintainer or reviewer",
  stale: "approved an older head",
  contributor: "wrote a commit here",
};

const shortSha = (sha) => sha.slice(0, 7);
const shownPaths = 3;
function ignoredReason({ reason, detail, paths }) {
  const label = ignoredLabels[reason] ?? reason;
  if (paths?.length) {
    const more = paths.length - shownPaths;
    const shown = paths.slice(0, shownPaths).map(code).join(", ");
    return `${label}; later commits change ${shown}${more > 0 ? ` and ${plural(more, "more path")}` : ""}, which ${paths.length === 1 ? "needs" : "need"} a fresh approval`;
  }
  return detail ? `${label}, ${detail}` : label;
}

const cell = (value) =>
  String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\s+/g, " ")
    .trim();
const code = (value) => {
  const text = cell(value);
  const fence = "`".repeat(
    Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length)) + 1,
  );
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
};
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const mdTable = (header, aligns, rows) =>
  [
    `| ${header.join(" | ")} |`,
    `| ${aligns.join(" | ")} |`,
    ...rows.map((row) => `| ${row.join(" | ")} |`),
  ].join("\n");
const isWaiting = (code) =>
  code === "approvals" ||
  code === "decision" ||
  code === "window" ||
  code.startsWith("owner:");
const areaName = (id, policy) =>
  policy.areas.find((area) => area.id === id)?.name ?? id;
const requirementLabel = (code, policy) =>
  code.startsWith("owner:")
    ? `Owner: ${areaName(code.slice(6), policy)}`
    : (requirementLabels[code] ?? code);
const signalLabel = (code) => signalLabels[code] ?? code;

const failureDetails = {
  "unknown-type": (_detail, policy) =>
    `start the title with one of ${policy.types.map(code).join(", ")}, as in ${code("fix(react): keep the composer focused")}`,
  "refactor-changes-api": (detail) =>
    `a \`refactor\` must not change ${code(detail)}; retitle it or split the change`,
  "refactor-changes-exports": (detail) =>
    `a \`refactor\` must not change the exports map in ${code(detail)}`,
  "refactor-changes-assertions": (detail) =>
    `a \`refactor\` must not change test assertions in ${code(detail)}`,
  "manifest-invalid": (detail) => `${code(detail)} is not valid JSON`,
  "files-incomplete": (detail) =>
    `GitHub listed ${detail} changed files, so the tier cannot be computed; split the pull request`,
};

function windowEnd(tier, context, policy) {
  const readyAt = Date.parse(context?.readyForReviewAt);
  if (Number.isNaN(readyAt)) return null;
  return new Date(readyAt + policy.windowHours[tier] * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}

function requirementDetail(item, tier, context, policy, waivers) {
  const failure = failureDetails[item.code];
  let detail = failure ? failure(item.detail, policy) : cell(item.detail);
  if (item.code === "window") {
    const until = windowEnd(tier, context, policy);
    if (until !== null) {
      const hours = policy.windowHours[tier];
      detail = `${hours} hours after ready for review, until ${until} UTC`;
    }
  }
  const waiver = waivers.get(item.code);
  return waiver
    ? `${detail}; an owner can waive it with ${code(`${policy.labels.overridePrefix}${waiver}`)}`
    : detail;
}

export function statusLine({ tierResult, requirementResult, context }, policy) {
  const { tier } = tierResult;
  const { unmet } = requirementResult;
  if (unmet.length === 0) return `T${tier} · review requirements met`;

  const changes = [
    ...new Set(
      unmet
        .filter(({ code }) => !isWaiting(code))
        .map(({ code }) => requirementLabel(code, policy))
        .map((label) => label[0].toLowerCase() + label.slice(1)),
    ),
  ];
  if (changes.length) return `T${tier} · needs a change: ${changes.join(", ")}`;

  const waiting = unmet.map(({ code, maintainer }) => {
    if (code === "approvals")
      return maintainer ? "1 maintainer approval" : "1 approval";
    if (code.startsWith("owner:"))
      return `${areaName(code.slice(6), policy)} owner approval`;
    if (code === "decision") return "an accepted decision";
    const until = windowEnd(tier, context, policy);
    return until === null
      ? `the ${policy.windowHours[tier]}-hour window`
      : `the window until ${until} UTC`;
  });
  const list =
    waiting.length === 1
      ? waiting[0]
      : `${waiting.slice(0, -1).join(", ")} and ${waiting.at(-1)}`;
  return `T${tier} · waiting on ${list}`;
}

export function renderComment(evaluation, policy) {
  const { tierResult, requirementResult, advice, context } = evaluation;
  const { tier } = tierResult;
  const reasons = tierResult.reasons.toSorted((a, b) => b.tier - a.tier);
  const { unmet, waived, approvals } = requirementResult;
  const rules = `[CONTRIBUTING.md](https://github.com/${policy.repository}/blob/main/CONTRIBUTING.md#review-policy)`;
  const [top] = reasons;
  const out = [
    marker,
    `### review-tier: ${statusLine(evaluation, policy)}`,
    "",
    policy.reviewTierCheck.mode === "enforce"
      ? `_Required to merge. Rules in ${rules}._`
      : `_Shadow mode: advice only, this check never blocks a merge. Rules in ${rules}._`,
    "",
    `- **T${tier}, ${tierNames[tier]} tier:** ${top ? `${signalLabel(top.code)} ${code(top.detail)}${reasons.length > 1 ? `, and ${plural(reasons.length - 1, "more signal")}` : ""}` : "no risk signals"}`,
    `- **Approvals:** ${approvals.counted.length ? `${approvals.counted.join(", ")} counted` : unmet.some((item) => item.code === "approvals" || item.code.startsWith("owner:")) ? "none counted yet" : "none needed"}${(approvals.carried ?? []).map(({ login, sha }) => ` · ${login} carried over (approved ${code(shortSha(sha))}, later commits stay within T0)`).join("")}${approvals.ignored.length ? ` · ${approvals.ignored.map((item) => `${item.login} ignored (${ignoredReason(item)})`).join(", ")}` : ""}`,
    ...waived.map(
      ({ code, signal, by }) =>
        `- **Waived:** ${requirementLabel(code, policy)}, by ${by} with \`${policy.labels.overridePrefix}${signal}\``,
    ),
  ];
  if (unmet.length) {
    out.push(
      "",
      mdTable(
        ["Still needed", "Detail"],
        ["---", "---"],
        unmet.map((item) => [
          `${isWaiting(item.code) ? "⏳" : "❌"} ${requirementLabel(item.code, policy)}`,
          requirementDetail(
            item,
            tier,
            context,
            policy,
            new Map([
              ...tierResult.failures
                .filter((failure) => failure.override !== null)
                .map((failure) => [failure.code, failure.override]),
              ...(policy.labels.overrideSignals.includes("window")
                ? [["window", "window"]]
                : []),
            ]),
          ),
        ]),
      ),
    );
  }
  if (advice.length) {
    out.push(
      "",
      "**Worth a look** (never blocks a merge):",
      "",
      ...advice.map((line) => `- ${line}`),
    );
  }
  const signals = [];
  if (reasons.length) {
    const shown = reasons.slice(0, 25);
    signals.push(
      "",
      "<details>",
      `<summary>${plural(reasons.length, "signal")} behind the tier</summary>`,
      "",
      mdTable(
        ["Signal", "Tier", "Where"],
        ["---", "---:", "---"],
        shown.map((reason) => [
          signalLabel(reason.code),
          `T${reason.tier}`,
          code(reason.detail),
        ]),
      ),
      ...(reasons.length > shown.length
        ? ["", `_${reasons.length - shown.length} more signals omitted._`]
        : []),
      "",
      "</details>",
    );
  }
  const footer = [
    context?.headSha ? `Evaluated on \`${context.headSha.slice(0, 7)}\`` : null,
    unmet.some((item) => isWaiting(item.code))
      ? "⏳ Waits on reviewers or time"
      : null,
    unmet.some((item) => !isWaiting(item.code)) ? "❌ Needs a change" : null,
  ].filter(Boolean);
  const render = (section) =>
    [
      ...out,
      ...section,
      ...(footer.length ? ["", footer.join(" · ")] : []),
    ].join("\n");
  const full = render(signals);
  return full.length <= 60_000
    ? full
    : render([
        "",
        `_${plural(reasons.length, "signal")} behind the tier, too long to list here._`,
      ]);
}
