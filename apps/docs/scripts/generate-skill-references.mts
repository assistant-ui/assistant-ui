import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import generated from "../lib/agent-skills.generated.json" with { type: "json" };

const [REPO, COMMIT] = generated.source.split("@") as [string, string];
const SKILLS_DIR = "assistant-ui/skills";
const OUTPUT_PATH = path.join(
  process.cwd(),
  "lib",
  "agent-skill-references.generated.json",
);
const FETCH_TIMEOUT_MS = 15_000;

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "assistant-ui-docs",
  };
  const token = process.env["GITHUB_TOKEN"];
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

async function fetchText(url: string, headers?: Record<string, string>) {
  const response = await fetch(url, {
    ...(headers ? { headers } : {}),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} responded ${response.status}`);
  return response.text();
}

const tree = JSON.parse(
  await fetchText(
    `https://api.github.com/repos/${REPO}/git/trees/${COMMIT}?recursive=1`,
    githubHeaders(),
  ),
) as { tree: { path: string; type: string }[] };

const names = new Set(generated.skills.map((skill) => skill.name));
const pattern = new RegExp(`^${SKILLS_DIR}/([^/]+)/(.+)$`);
const entries = tree.tree.flatMap((entry) => {
  const match = pattern.exec(entry.path);
  const [, skill, file] = match ?? [];
  if (entry.type !== "blob" || !skill || !file || file === "SKILL.md")
    return [];
  if (!names.has(skill)) throw new Error(`${skill} is not in the snapshot`);
  return [{ skill, file, path: entry.path }];
});

const references: Record<string, { path: string; content: string }[]> = {};
for (const entry of entries) {
  const content = await fetchText(
    `https://raw.githubusercontent.com/${REPO}/${COMMIT}/${entry.path}`,
  );
  (references[entry.skill] ??= []).push({ path: entry.file, content });
}

await fs.writeFile(
  OUTPUT_PATH,
  `${JSON.stringify({ source: generated.source, references }, null, 2)}\n`,
);
execFileSync(
  path.join(process.cwd(), "..", "..", "node_modules", ".bin", "oxfmt"),
  [OUTPUT_PATH],
  { stdio: "inherit" },
);
console.log(
  `Wrote ${entries.length} reference files from ${generated.source}.`,
);
