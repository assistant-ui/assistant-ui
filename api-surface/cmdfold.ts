declare const INLINE_CODE: readonly InlineCode[];

interface InlineCode {
  commands: readonly string[];
  code: readonly string[];
  language: string;
  stdin?: "always" | "empty";
  takes?: readonly string[];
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

interface PlacedCommand {
  line: number;
  endLine: number;
  text: string;
  role?: Role | undefined;
}

type Role = "edit" | "neutral" | "read";

declare function fold(command: string): string;

declare namespace entry_root_exports {
  export { INLINE_CODE, InlineCode, Part, PlacedCommand, Role, fold, partsOf, roleOf, rolesIn, stdinLanguageOf };
}

declare function partsOf(command: string): Part[];

declare function roleOf(command: string): Role;

declare function rolesIn(lines: readonly string[], commands: readonly PlacedCommand[]): {
  roles: Role[];
  quiet: Map<number, number>;
};

declare function stdinLanguageOf(command: string): string | undefined;

export { entry_root_exports as entry_root };
