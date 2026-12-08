---
"assistant-cloud": patch
---

`CloudMessagePersistence` saves a reply while Assistant Cloud rolls out v0.2.12. An older pod refuses every write under a run lease opened on a v0.2.12 pod with `lease_mismatch`, until a v0.2.12 pod has taken one of the run's writes. Such a write is stored without the lease when a heartbeat shows the lease still running, and the run keeps its lease. A run that a newer run has already replaced still stores nothing.
