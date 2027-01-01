---
"assistant-ui": patch
---

fix(cli): `create` keeps the project folder when only installing its dependencies failed, and prints the commands that finish it; a second `create` into that folder stops until the folder is empty
