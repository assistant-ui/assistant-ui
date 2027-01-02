## CONTRIBUTING

A big welcome and thank you for considering contributing to assistant-ui! It’s people like you that make it a reality for users in our community.

You can contribute by opening an issue, or by making a pull request. [Opening an issue](#opening-an-issue) says what an issue needs, and [Opening a pull request](#opening-a-pull-request) says when to open one first.

Project conventions live in [`AGENTS.md`](./AGENTS.md) and in the `AGENTS.md` of the directory you change, such as [`packages/AGENTS.md`](./packages/AGENTS.md) for package code and runtime adapters; please read and follow them.

For bug fixes, behavior changes, and test reviews, follow the [test-quality guidance](./.claude/skills/test-quality/tests.md) and consult the [mocking guidance](./.claude/skills/test-quality/mocking.md) when using test doubles. In the PR's Verification section, identify the supported behavior protected by the tests, list exact checks and results, and, for a bug, demonstrate failure without the fix and success with it. State any verification limitations.

### Setting up your environment

You need to have Node.js installed on your computer. We develop with the latest LTS version of Node.js.

Install the dependencies:

```sh
pnpm install
```

Make an initial build:

```sh
pnpm turbo build
```

(some packages rely on build outputs from other packages, even if you want to start the project in development mode)

### Running the project

To run the docs project in development mode:

```sh
cd apps/docs
pnpm dev
```

To build the docs and check them for broken internal links (`LINKINATOR_EXTERNAL=1` adds external links, as the weekly run does):

```sh
NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED=1 NEXT_PUBLIC_WEBMCP_ENABLED=1 pnpm turbo run check:links --filter=@assistant-ui/docs-site
```

To build the docs and run Lighthouse against the score thresholds in `apps/docs/lighthouserc.yml` (reports land in `apps/docs/.lighthouseci/reports`; set `CHROME_PATH` if Chrome is not installed in its default location):

```sh
NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED=1 NEXT_PUBLIC_WEBMCP_ENABLED=1 pnpm turbo run check:lighthouse --filter=@assistant-ui/docs-site
```

To run the examples project in development mode:

```sh
cd examples/<your-example>
pnpm dev
```

### Coverage shard runtimes

The two coverage jobs assign every workspace with a `test:coverage` script once. `scripts/coverage-runtimes.json` supplies millisecond weights so packages with similar file counts but different execution costs do not overload one shard. The plan job computes the split once per run: workspaces whose coverage task hits the Turbo cache restored from main weigh nothing, and only cache misses are balanced by runtime. A new, unmeasured workspace is assigned the median recorded runtime and reported on stderr; it is never omitted.

Refresh the profile after substantial suite or runner changes. Download both shard job logs from several successful pull request runs on comparable revisions:

```sh
gh api repos/assistant-ui/assistant-ui/actions/jobs/<job-id>/logs > /tmp/coverage-<job-id>.log
node scripts/coverage-runtimes.mjs /tmp/coverage-*.log > /tmp/coverage-runtimes.json
```

After the command succeeds, inspect the result and replace `scripts/coverage-runtimes.json` with it. A partial refresh preserves the recorded weights of current workspaces with no fresh sample. The generator matches masked task names against workspace manifests and uses the Vitest root, when available, to distinguish packages. If a fresh task cannot be identified uniquely, the command fails. Use logs from the matching revision that identify the package or its directory.

The generator excludes cache replays, adds sequential Vitest/Node runner durations within each package, and takes the median across samples. These are scheduling weights, not predicted CI completion times: Turbo runs two tasks concurrently, and dependency builds, coverage reporting and the separate compiler lane add work outside those runner durations. Keep all suites and coverage thresholds when refreshing the profile; verify the resulting assignment and hosted job durations.

### Opening an issue

Pick the issue form that matches what you are reporting. Usage questions go to Discord.

- An issue created through the API or `gh` skips the forms, so give it the same headings as the matching form in `.github/ISSUE_TEMPLATE/`, set the issue type the form sets (`Bug`, `Feature` or `Task`), and add the label it applies. This holds for maintainers and for agents.
- Label by what the issue is. `bug` means shipped code misbehaves. Documentation takes `type/docs`, performance `type/perf`, refactors `type/refactor`, and CI and other upkeep `maintenance`.
- State how a bug was found and whether it was reproduced. A finding from reading the source that nobody ran says so and still includes the snippet expected to fail, since an issue a maintainer cannot reproduce is closed.
- Link the pull request or issue a follow-up came from.
- Report a vulnerability through a private advisory (see [`SECURITY.md`](./SECURITY.md)), including one a maintainer or an agent finds. Hardening with no exploit path can be a public issue.
- Do not name, link, or quote anything from a private repository.

### Opening a pull request

Open an issue before a non-trivial feature pull request, so a maintainer can confirm the direction is wanted before you invest in code. Trivial fixes, such as a typo or a small docs change, need no issue.

- Keep one concern per pull request, so each one can be reviewed, approved, and reverted on its own.
- Before opening a pull request or after substantive revisions, use the [change-review skill](./.claude/skills/change-review/SKILL.md) to apply the existing repository review standards to the diff.
- Attach a minimal reproduction to every bug report and fix: a repository, a sandbox, or a snippet on the exact version. An issue or pull request whose behavior a maintainer cannot reproduce is closed.
- Do not add an example app that duplicates one in `examples/`. A new example belongs in a repository of your own unless a maintainer asked for it here.
- Title the pull request `<type>(<scope>): <observable outcome>`, for example `fix(react): preserve message status when switching threads` or `feat: expose runtime metadata mutation`. Omit the scope when no package or surface name improves the title, and put trade-offs and divergences in the body. The type is one of `fix`, `feat`, `docs`, `test`, `perf`, `refactor`, `chore`, `ci`, `build` or `revert`.
- Write the description yourself in the sections of `.github/pull_request_template.md`, before any automated summary, so a reviewer can judge the change without reverse-engineering the diff; a bot-generated summary or badge is not a description. Omit the sections that do not apply, and keep long analysis in the linked issue.

Maintainers add the `preview` label to a ready pull request to publish installable package previews through pkg.pr.new. Every later push updates them while the label stays, and a draft publishes nothing until it is marked ready.

### Review policy

Every pull request gets a tier from T0 to T3, and the `review-tier` check reports the tier, the reasons for it, and what the merge still needs. The check stays in progress while the pull request waits on approvals, the waiting window, or a decision, and fails only when the pull request itself needs a change. `.github/review-policy.json` holds the areas, their owner teams, the package owners and the thresholds; `.github/CODEOWNERS` and the branch rulesets are generated from it by `scripts/sync-review-policy.mjs`.

| Tier | Triggered by | Needs before merge |
| --- | --- | --- |
| T0 | Only `apps/`, `examples/`, `templates/` (except the archives T3 names), Markdown outside contract areas, changeset text, or new tests outside contract areas | Nothing more when a maintainer authored it; otherwise 1 approval from a maintainer, an area owner or a member of the `reviewers` team |
| T1 | Package code outside contract areas that changes no public API or documented behavior, and the private `api-surface/package.json` and `api-surface/tsconfig.json` | 1 approval from a maintainer, an area owner or a member of the `reviewers` team; from a maintainer when the author is none of those |
| T2 | A contract area (`packages/tap`, `packages/store`, `packages/assistant-stream`, `api-surface/*.ts`, `.github/`, the policy scripts, the tap and store docs), added or changed public exports, a changed `exports` map or manifest contract field, or a new `@deprecated` | 1 approval from an owner of each affected area (export, `exports` map, manifest and `@deprecated` changes count as the Public API area), and 24 hours open after ready for review |
| T3 | A `behavior-change` label, a removed or renamed export or entry point, a new package or subpath, a new runtime, peer or optional dependency or an upstream major, an added or changed install, pack or publish script in any `package.json`, a dependency entry in a `package.json` that newly resolves outside the registry (a new or retargeted `npm:` alias, or a git, URL or hosted shorthand spec), a `.pnpmfile.*`, a `.npmrc` anywhere, a `.tgz`, `.tar.gz` or `.tar` archive outside every area, a `refactor` that spans two or more packages, workflow permissions, secrets or privileged triggers, release workflows, or this policy (`.github/review-policy.json` and the scripts and workflows that enforce it). A change to any `pnpm-workspace.yaml`, at the root or nested, is T3 unless every changed line is a blank or comment line; an override key with an unquoted registry semver range under `overrides`; an exact-version package key under `allowBuilds` paired with a different exact version of the same package and the same unquoted boolean on the other side of the patch, with no version of that package on both sides; or an exact-version list item under `minimumReleaseAgeExclude` or `trustPolicyExclude`. Any of these may end with a ` # comment`. Keys and list items may be unquoted, single-quoted or double-quoted, but must contain no backslash. Anything else in the file is T3, including quoted values or flow-style entries, added or removed top-level keys, and a change whose section the diff does not show. Renaming or deleting the file or an unavailable patch is also T3. | T2's approval (a maintainer's when no contract area is affected), a linked issue labeled `decision: accepted` by an owner of the affected area (by a maintainer when no contract area is affected), and 72 hours open after ready for review |

- An approval of an older commit carries over to the current head when that commit is still in the branch history and the commits since change only what T0 covers and no `package.json`, and the `review-tier` comment says so. Any other push, a force-push or rebase, or a comparison GitHub cannot complete makes earlier approvals stale, and the comment names the paths or the reason. Approvals never count from the author or from anyone who authored or committed a commit in the pull request; committing a review suggestion or updating the branch from the web makes you one.
- Every review thread is resolved before merge, every check passes (the rulesets require `autofix`, `Build Changed Packages`, `Typecheck Changed Packages`, `Review Policy Scripts`, `Test Coverage`, `review-tier` and `TraceHub traces`), and the `review-tier` comment lists nothing still needed.
- The `review-tier` comment also lists advice under "Worth a look", such as another pull request that is open or already merged for the same issue, a `feat` with no linked issue, a description with no Verification or AI use text, or coverage thresholds and measured-file selections that changed. Coverage advice compares literal settings in `vitest.config.*` and `vite.config.*`; it does not evaluate imported or computed configuration. Advice never blocks a merge.
- Policy globs match dot-prefixed files too, so `.github/**` covers `.github/workflows/.x.yml`; the T0 path, test and generated globs do not, so a dotfile never lowers a tier. The check fails when GitHub lists fewer changed files than the pull request reports, or reports no valid count.
- Size never lowers a tier. A T2 or T3 pull request that changes more than 400 lines outside tests, generated files and the T0 paths lands as a stack of smaller pull requests.
- The title type is a claim reviewers hold the pull request to: `fix` demonstrates regression coverage (extend an existing test or table first and add a separate case only for a distinct failure mode or boundary), `feat` links an issue where a maintainer confirmed the direction, and `perf` attaches x-performance numbers for a package x-performance benches, or its own before and after measurement (wall time, process or request counts) for anything x-performance does not measure, such as scripts, workflows and apps. The check verifies `refactor`: it fails a refactor that changes `api-surface/`, an `exports` map or an existing test assertion.
- An owner of the affected area may add `review-tier/override: size`, `review-tier/override: type` or `review-tier/override: window`, with a comment giving the reason. An override waives that one signal until the label is removed and never lowers the approvals a tier needs.
- A package listed under `packageOwners` in the policy keeps its tier, but its public API changes skip the Public API owner: any maintainer other than the author approves them, and only the package's named owners or an organization owner accepts the decision and adds `window` and `size` overrides. This holds only while every T2 and T3 signal in the pull request comes from that package; otherwise the rules above apply.
- Only organization owners can bypass the rulesets, and only for their own pull requests. The weekly review health issue lists every bypass and override.
- Any maintainer may open a revert, without discussion, of a pull request merged within 7 days that broke `main`, skipped this policy, or drew an owner's objection. The revert is reviewed at its own tier.
- Pull requests merge through the merge queue with auto-merge, which tests the merged result before it lands.
- Maintainers aim to give outside pull requests a first response within 2 business days.

#### AI-assisted contributions

- State in the pull request which tools wrote or changed code and how you verified the result. You must be able to explain every line; a pull request its author cannot explain is closed without review.
- Organization members, collaborators and anyone with write access attach the agent sessions behind their pull requests with [TraceHub](https://www.npmjs.com/package/tracehub): run `npx --yes tracehub setup` once, then commit from a Claude Code, Codex or OpenCode session. A pull request made without an agent passes once its context is attached with `npx --yes tracehub context add --pr <n>`. The `TraceHub traces` check fails a pull request with neither, and is skipped for bots and outside contributors.
- Bots open draft pull requests only. A maintainer who adopts a bot draft becomes its accountable author.
- Contributors without write access can have 3 open non-draft pull requests at a time, and contributors with write access who are not maintainers 5. While an author is over the cap, the check fails their pull requests, and it checks them again when one is closed or converted to a draft.
- Rebase only to resolve a conflict; the merge queue tests every pull request against the latest `main`.

### Adding a changeset

Every pull request that changes packages must include a changeset, otherwise your changes won't be published to npm. CI enforces this: the Changeset Semver Check fails a pull request that edits a published package's shipped files without a changeset naming that package. Tests and top-level Markdown files do not count, comment-only source edits do, and a `package.json` edit counts when it changes what consumers install. Bumping `version`, editing `devDependencies` or a `scripts` entry nobody installing your package runs, and moving the range (not the name) of a dependency on another workspace package are all handled by the release itself, so they need nothing from you; every other field needs a changeset naming that package, `exports`, `files`, `bin`, `sideEffects`, `engines`, `publishConfig`, `peerDependenciesMeta`, an install hook and a third-party range among them.

The check counts pending changesets added or edited by the PR. It ignores dotfiles, README files and agent instructions. Changesets under `.changeset/pre/` count outside active prerelease mode, including when exiting a prerelease.

Note, this does not apply to packages like `@assistant-ui/docs-site` or `@assistant-ui/shadcn-registry` which are not published to npm, they are deployed on Vercel.

Python packages under `python/` take no changeset. Leave their `pyproject.toml` version alone too: a maintainer bumps it in a release pull request right before publishing to PyPI, and the Changeset Semver Check fails a pull request that changes it alongside other package edits.

The `assistant-ui` CLI ships the files copied from `templates/cloud-harness/`. Adding, editing, or deleting one requires an `assistant-ui` changeset, unless the edit only moves the version in a workspace package's range in its `package.json`, which the release handles. Files excluded by the starter copy script do not count.

Create a changeset by running:

```sh
pnpm changeset
```

This will detect which packages changed and prompt you to select type (major, minor, patch) and a description of your changes.

#### Which type to pick

**Almost always `patch`** — even for new features and new exports. Here's why:

Most assistant-ui packages are at `0.x` versions (e.g. `0.12.15`). In semver, the caret range `^` behaves differently for `0.x` than for `1.x+`:

| Range | Allows | Example |
|-------|--------|---------|
| `^1.3.12` | any minor or patch (`>=1.3.12 <2.0.0`) | `1.4.0` is fine |
| `^0.12.15` | only patches (`>=0.12.15 <0.13.0`) | `0.13.0` is **out of range** |

This means a **minor bump on a `0.x` package breaks every dependent's caret range**, causing changesets to cascade patch bumps across the entire dependency graph. That creates version churn and noisy changelogs for no real benefit.

**The rules:**

- **patch**: Use for all changes — bug fixes, new features, refactors, new exports
- **minor**: Only when a maintainer explicitly requests it (causes cascading patch bumps across all dependent packages)
- **major**: Only for planned stable releases (`1.0`, `2.0`) — never without maintainer approval

If you forget to add a changeset before merging, create a new PR and run `pnpm changeset` locally to create a changeset. You'll be prompted to manually select the packages that were changed, set update type, and add description. Commit the changeset file, push the changes, and merge the PR.

You can also add changesets on open PRs directly from GitHub using the changeset bot's link in PR comments.

### Releasing

Our CI checks for changesets in `.changeset/` on `main` and will create an "update versions" PR which versions the packages, updates the changelog, and publishes the packages to npm on merge.

That release waits for approval in the `npm Publish` environment. When the version of `@assistant-ui/trajectory` changes on `main`, `.github/workflows/npm-publish-trajectory.yaml` publishes it without approval unless it needs a workspace version that isn't on npm yet.

If the automatic run failed or missed a release, run **npm Publish trajectory** manually on `main` with `workflow_dispatch`. If the packed check rejected an unpublished version older than npm’s `latest`, use a newer release commit that includes the current versions. Retrying the old commit will fail again. Otherwise, set the optional `releaseSha` to the release commit’s full 40-character SHA to retry that version after `main` has moved on. Leave it blank to use the current tip of `main`.
