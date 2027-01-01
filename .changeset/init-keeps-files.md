---
"assistant-ui": patch
---

fix(cli): `init` no longer replaces files without asking, and `init` and `add` no longer report success when files are missing

- `init --yes` in a project that has one of the files it writes with other content (such as `lib/utils.ts` or `components/ui/button.tsx`) lists them, changes nothing and exits with code 1. Pass `--overwrite` to replace them as before. Without `--yes`, it asks.
- `init` exits with code 1 when shadcn stopped before all files were written, and in a Next.js project without the App Router, where its files never built.
- `add` without a terminal exits with code 1 and lists what is missing when shadcn stopped at a file of yours, where it printed a success message. This check does not cover `--path`.
