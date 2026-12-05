# Core Sync source lifecycle

Core Sync keeps a destination's managed distribution aligned with the current source: a cleared source is delivered whole, a managed path that leaves the distribution is retired after the user confirms, and a source the registry no longer clears is never treated as a file to delete silently.

**Status:** achieved

## Requirements

- [x] R1 — A managed path that is absent from the desired distribution is retired: its file is deleted only after the user confirms the exact list, and declining leaves every file and the inventory unchanged.
- [x] R2 — A managed path that the distribution still contains is replaced by the desired file, whatever its previous content.
- [x] R3 — A newly cleared source is delivered by the ordinary synchronization run, without a separate enrollment command.
- [x] R4 — A source that changed replaces every destination it is bound to.
- [x] R5 — A path no binding manages is never written or removed.
- [x] R6 — A retired path that is already absent performs no operation, and its inventory entry is dropped by the run that completes the retirement.
