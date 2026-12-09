import generated from "./agent-skills.generated.json";

export type AgentSkill = {
  name: string;
  description: string;
  frontmatter?: Record<string, string>;
  content: string;
};

const { source, fetchedAt } = generated as {
  source: string;
  fetchedAt?: string;
};

const updatedAt = new Map<string, string>();
const skills = (
  generated.skills as (AgentSkill & { updatedAt?: string })[]
).map(({ updatedAt: time, ...skill }): AgentSkill => {
  if (time) updatedAt.set(skill.name, time);
  return skill;
});

/** When the skill last changed in its source repository. */
export function getSkillUpdatedAt(name: string) {
  return updatedAt.get(name) ?? null;
}

/** Where the skills were read from and when: the `owner/repo@commit` pinned, and the time of the read. */
export function getSkillsSnapshot() {
  return { source, fetchedAt: fetchedAt ?? null };
}

export function getSkills(): AgentSkill[] {
  return skills;
}

export function listSkills(): Pick<AgentSkill, "name" | "description">[] {
  return skills.map(({ name, description }) => ({ name, description }));
}

export function getSkill(name: string): AgentSkill | undefined {
  return skills.find((skill) => skill.name === name);
}
