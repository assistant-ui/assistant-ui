---
"setup-agent": patch
---

`setup-agent env` now writes the env file through a temporary file renamed over it, so a failed write no longer empties the file, and it also works on Windows, where truncating the file failed with EPERM. Every line that assigns the key gets the new value, so a later duplicate no longer shadows it. `https://[::1]` setup URLs are accepted like `http://[::1]`.
