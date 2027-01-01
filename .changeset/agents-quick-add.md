---
"assistant-ui": patch
"@assistant-ui/react": patch
---

feat(cli): coding agents can run `add` in a project with a `components.json` and `init --yes` in a Next.js App Router project without one, with the default `@/*` import alias and without files it would replace, outside a setup session; the agent gate, `--help`, the READMEs and the `@assistant-ui/react` entry comment name these commands first, and `setup` everywhere else; `init` replaces the home page only when git shows that it is still the one `create-next-app` committed, and otherwise says where to render the assistant
