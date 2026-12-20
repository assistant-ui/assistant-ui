---
"@assistant-ui/trajectory": patch
---

fix: keep an edit's change and a written file exactly as written in the tree (no trimming), so copying one from its popover gives it byte for byte; `TREE_VERSION` is now 2, and trees from version 1 still draw
