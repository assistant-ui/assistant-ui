import { promises as fs } from "node:fs";
import path from "node:path";

const REPO = "assistant-ui/skills";
// The published skills are reviewed content, so the source is a commit this
// repo chose rather than whatever the upstream branch holds at build time.
// Bump it by PR and regenerate the snapshot in the same change.
const COMMIT = "c33e8f5c2532d795639583da249c7b9850dd59ec";
const SKILLS_DIR = "assistant-ui/skills";
const API_BASE = `https://api.github.com/repos/${REPO}`;
const rawSkillUrl = (commit: string, name: string) =>
  `https://raw.githubusercontent.com/${REPO}/${commit}/${SKILLS_DIR}/${name}/SKILL.md`;
const OUTPUT_PATH = path.join(
  process.cwd(),
  "lib",
  "agent-skills.generated.json",
);
// Kept apart because only the Library reads the reference files, and the
// skills file ships to every route that lists skills.
const REFERENCES_OUTPUT_PATH = path.join(
  process.cwd(),
  "lib",
  "agent-skill-references.generated.json",
);
const FETCH_TIMEOUT_MS = 15_000;

type GeneratedSkill = {
  name: string;
  description: string;
  frontmatter: Record<string, string>;
  content: string;
};

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "assistant-ui-docs",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function fetchText(url: string, headers?: Record<string, string>) {
  const response = await fetch(url, {
    ...(headers ? { headers } : {}),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${url} responded ${response.status}`);
  }
  return response.text();
}

/** The skill folders, and every file in them besides SKILL.md. */
async function listSkillTree() {
  const tree = JSON.parse(
    await fetchText(
      `${API_BASE}/git/trees/${COMMIT}?recursive=1`,
      githubHeaders(),
    ),
  ) as { tree: { path: string; type: string }[] };
  const pattern = new RegExp(`^${SKILLS_DIR}/([^/]+)/(.+)$`);
  const files = tree.tree.flatMap((entry) => {
    const [, skill, file] = pattern.exec(entry.path) ?? [];
    return entry.type === "blob" && skill && file
      ? [{ skill, file, path: entry.path }]
      : [];
  });
  const names = files
    .filter((entry) => entry.file === "SKILL.md")
    .map((entry) => entry.skill)
    .sort();
  if (names.length === 0) {
    throw new Error(`no ${SKILLS_DIR}/*/SKILL.md entries in ${REPO}`);
  }
  const references = files.filter(
    (entry) => entry.file !== "SKILL.md" && names.includes(entry.skill),
  );
  return { names, references };
}

function parseFrontmatter(markdown: string, name: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(markdown);
  if (!match) throw new Error(`${name}/SKILL.md has no frontmatter`);
  const fields: Record<string, string> = {};
  for (const line of match[1]!.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const field = /^([\w-]+):(.*)$/.exec(line);
    const raw = field?.[2]?.trim() ?? "";
    if (!field || /^['>|[{&*!%@`]/.test(raw)) {
      throw new Error(
        `${name}/SKILL.md has frontmatter this generator cannot read: ${line}`,
      );
    }
    fields[field[1]!] = raw.startsWith('"') ? (JSON.parse(raw) as string) : raw;
  }
  return { fields, body: markdown.slice(match[0].length).trim() };
}

// Skills link to their reference files and to sibling skills relatively;
// served out of the docs site those paths resolve nowhere, so they are
// pointed back at the source repo.
function absolutizeRelativeLinks(text: string, name: string, commit: string) {
  const base = rawSkillUrl(commit, name);
  return text.replaceAll(
    /\]\((\.\.?\/[^)\s]+)\)/g,
    (_, target: string) => `](${new URL(target, base).href})`,
  );
}

async function fetchSkill(
  name: string,
  commit: string,
): Promise<GeneratedSkill> {
  const markdown = await fetchText(rawSkillUrl(commit, name));
  const { fields, body } = parseFrontmatter(markdown, name);
  const { name: declared, description, ...frontmatter } = fields;
  if (declared !== name) {
    throw new Error(`${name}/SKILL.md declares name ${declared ?? "none"}`);
  }
  if (!description) {
    throw new Error(`${name}/SKILL.md has no description`);
  }
  return {
    name,
    description: absolutizeRelativeLinks(description, name, commit),
    frontmatter,
    content: absolutizeRelativeLinks(body, name, commit),
  };
}

async function main() {
  const tree = await listSkillTree();
  const skills = await Promise.all(
    tree.names.map((name) => fetchSkill(name, COMMIT)),
  );
  const references: Record<string, { path: string; content: string }[]> = {};
  for (const entry of tree.references) {
    const content = await fetchText(
      `https://raw.githubusercontent.com/${REPO}/${COMMIT}/${entry.path}`,
    );
    (references[entry.skill] ??= []).push({ path: entry.file, content });
  }
  const source = `${REPO}@${COMMIT}`;
  await fs.writeFile(
    OUTPUT_PATH,
    `${JSON.stringify({ source, skills }, null, 2)}\n`,
  );
  await fs.writeFile(
    REFERENCES_OUTPUT_PATH,
    `${JSON.stringify({ source, references }, null, 2)}\n`,
  );
  console.log(
    `Wrote ${skills.length} agent skills and ${tree.references.length} reference files from ${REPO}@${COMMIT.slice(0, 7)} to ${path.relative(process.cwd(), OUTPUT_PATH)} and ${path.relative(process.cwd(), REFERENCES_OUTPUT_PATH)}`,
  );
}

await main();
