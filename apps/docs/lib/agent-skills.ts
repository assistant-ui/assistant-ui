import generated from "./agent-skills.generated.json";

export type AgentSkill = {
  name: string;
  description: string;
  frontmatter?: Record<string, string>;
  content: string;
  /** When the skill last changed in its source repository. */
  updatedAt?: string;
};

const { skills, source, fetchedAt } = generated as {
  skills: AgentSkill[];
  source: string;
  fetchedAt?: string;
};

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
