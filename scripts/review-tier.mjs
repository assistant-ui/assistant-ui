#!/usr/bin/env node

import { isExecutedAsMain } from "./lib/main.mjs";
import { main } from "./review-tier/orchestrate.mjs";

export { gatherPeople, gatherPullRequest } from "./review-tier/collect.mjs";
export { renderComment, statusLine } from "./review-tier/comment.mjs";
export { evaluatePullRequest } from "./review-tier/evaluate.mjs";
export { dailySweepCron, main } from "./review-tier/orchestrate.mjs";
export { publish } from "./review-tier/publish.mjs";

if (isExecutedAsMain(import.meta.url, process.argv[1])) {
  main()
    .then((exitCode) => {
      process.exitCode = exitCode;
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
