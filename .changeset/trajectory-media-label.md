---
"@assistant-ui/trajectory": patch
---

Label media in the transcript tree with its media type, so a step that returned or carried an image no longer reads as empty. `TREE_VERSION` is now 9 so cached transcripts pick up the change.
