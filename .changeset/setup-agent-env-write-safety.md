---
"setup-agent": patch
---

`setup-agent env` now writes the env file through a temporary file renamed over it. A failed write no longer empties the file, and the command works on Windows, where truncating the file failed with EPERM. If the file cannot be replaced after the key was taken, the error names the temporary file that holds the new content. Every line that assigns the key gets the new value, so a later duplicate no longer shadows it. `https://[::1]` setup URLs are accepted like `http://[::1]`.
