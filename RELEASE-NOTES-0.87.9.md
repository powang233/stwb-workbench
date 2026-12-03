## STWB Workbench 0.87.9

### Core correctness
- Declarative knowledge spans now outrank generic markup spans. Speaker/dialogue templates can safely expose semantic content inside bracket wrappers.
- Speaker/dialogue templates emit explicit opening and closing delimiter spans, preserving wrappers while translating their contents.
- Entity candidate reports now read ENTITY-classified segments instead of the text-only translation payload.
- Manual command impact preview counts classified entity segments, so speaker extraction deltas are visible.
- Translation validation now reports whole-document structural fingerprint violations together with local inline-token violations.
- Semicolon scene-date compatibility distinguishes legacy full-width protected markers from ASCII-date unknown-review markers used by project rules.

### Verification
- Repaired UNKNOWN review, queue integration, entity candidate, manual command preview, structural injection and semicolon marker regressions.
