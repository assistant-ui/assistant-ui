---
"cmdfold": patch
---

fix: inline code that writes files (`fs.writeFileSync`, `open(…, "w")`, `File.write`) is an edit, and code that runs other programs or loads code of its own is neutral; `perl -pi -e` edits, and clustered switches (`perl -lne`, `ruby -pe`, `node -pe`) take code
