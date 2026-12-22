---
"unist-util-statepatch": patch
---

fix: diff and apply object keys named like `Object.prototype` members (`toString`, `constructor`, `__proto__`) as ordinary keys, so removing one is sent and adding `__proto__` no longer sets the prototype.
