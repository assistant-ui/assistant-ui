import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { reactCompiler } from "../x-buildutils/src/react-compiler.ts";

const compiledConverter = fileURLToPath(
  new URL(
    "./dist/react/runtimes/external-message-converter.js",
    import.meta.url,
  ),
);
const compiledInteractables = fileURLToPath(
  new URL("./dist/react/client/Interactables.js", import.meta.url),
);
const compiledRuntimeExtras = fileURLToPath(
  new URL("./dist/react/runtimes/createRuntimeExtras.js", import.meta.url),
);
const compiledMessagePartClient = fileURLToPath(
  new URL(
    "./dist/store/runtime-clients/message-part-runtime-client.js",
    import.meta.url,
  ),
);
const compiledAttachmentClient = fileURLToPath(
  new URL(
    "./dist/store/runtime-clients/attachment-runtime-client.js",
    import.meta.url,
  ),
);
const compiledThreadListItemClient = fileURLToPath(
  new URL(
    "./dist/store/runtime-clients/thread-list-item-runtime-client.js",
    import.meta.url,
  ),
);
const compiledMessageClient = fileURLToPath(
  new URL(
    "./dist/store/runtime-clients/message-runtime-client.js",
    import.meta.url,
  ),
);
const compiledComposerClient = fileURLToPath(
  new URL(
    "./dist/store/runtime-clients/composer-runtime-client.js",
    import.meta.url,
  ),
);

export default defineConfig({
  plugins: [reactCompiler()],
  resolve: {
    alias: [
      {
        find: /^\.\/external-message-converter$/,
        replacement: compiledConverter,
      },
      {
        find: /^\.\/Interactables$/,
        replacement: compiledInteractables,
      },
      {
        find: /^\.\/createRuntimeExtras$/,
        replacement: compiledRuntimeExtras,
      },
      {
        find: /^\.\/message-part-runtime-client$/,
        replacement: compiledMessagePartClient,
      },
      {
        find: /^\.\/attachment-runtime-client$/,
        replacement: compiledAttachmentClient,
      },
      {
        find: /^\.\/thread-list-item-runtime-client$/,
        replacement: compiledThreadListItemClient,
      },
      {
        find: /^\.\/message-runtime-client$/,
        replacement: compiledMessageClient,
      },
      {
        find: /^\.\/composer-runtime-client$/,
        replacement: compiledComposerClient,
      },
    ],
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: [
      "src/react/runtimes/**/external-message-converter.test.tsx",
      "src/react/client/Interactables.compiled.test.tsx",
      "src/react/runtimes/createRuntimeExtras.compiled.test.tsx",
      "src/store/runtime-clients/runtime-clients.compiled.test.tsx",
    ],
  },
});
