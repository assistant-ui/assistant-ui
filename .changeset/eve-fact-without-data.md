---
"@assistant-ui/eve": patch
---

An Eve session fact with a malformed payload, such as a `turn.settled` or `session.ended` fact whose `data` is not an object, a failed `session.ended` whose `cause` is not an object, or a `delivery.consumed` fact without a `parts` array, is now skipped when reading interrupted turns and message timestamps from the event log, instead of throwing during render and unmounting the page.
