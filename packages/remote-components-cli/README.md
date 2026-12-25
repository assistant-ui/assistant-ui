# `@assistant-ui/remote-components-cli`

Builds one React component (default export) into one self-contained HTML file. No config.

This CLI is private to the assistant-ui monorepo. Add `"@assistant-ui/remote-components-cli": "workspace:*"` to the consuming package’s `devDependencies`. Run `pnpm install` and `pnpm turbo build --filter=@assistant-ui/remote-components-cli` from the repository root, then run the CLI from the consuming package.

```sh
pnpm exec remote-components build rating.tsx   # dist/rating.html
pnpm exec remote-components build               # index.tsx → dist/index.html
pnpm exec remote-components build rating.tsx --out public/rating.html --watch
```

Docs: https://www.assistant-ui.com/remote-components/docs/cli
