interface Command {
  line: number;
  endLine: number;
  role: Role;
  structure: number[];
  quiet: number[];
}

interface Folded {
  text: string;
  role: Role;
  commands: Command[];
  parts: Part[];
}

type Part = {
  kind: "plumbing";
  start: number;
  end: number;
} | {
  kind: "code";
  start: number;
  end: number;
  language: string;
};

type Role = "edit" | "neutral" | "read";

declare function fold(command: string): Folded;

declare namespace entry_root_exports {
  export { Command, Folded, Part, Role, fold };
}

export { entry_root_exports as entry_root };
