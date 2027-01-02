import { fail } from "./output";

export type Parsed = {
  positional: string[];
  flags: Map<string, string | true>;
};

export const parseArgs = (argv: readonly string[]): Parsed => {
  const positional: string[] = [];
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (name.includes("=")) {
      fail(
        "--flag=value is not supported; options that take a value need a space before it",
      );
    }
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      flags.set(name, next);
      i++;
    } else {
      flags.set(name, true);
    }
  }
  return { positional, flags };
};

export const flagText = (flags: Parsed["flags"], name: string) => {
  const value = flags.get(name);
  if (value === true) return fail(`--${name} requires a value`);
  return value;
};

export const splitList = (value: string | undefined) =>
  value
    ?.split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
