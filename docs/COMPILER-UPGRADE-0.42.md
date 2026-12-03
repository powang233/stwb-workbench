# STWB Compiler Upgrade 0.42

## Added

- Stable retry-safe Translation Unit and fragment IDs using deterministic FNV-1a hashes.
- Source-text deduplication before provider calls.
- Provider-aware batching using `maxBatchItems` and `maxCharactersPerRequest`.
- Translation memory interface plus `InMemoryTranslationMemory` implementation.
- Cache keys include source language, target language, and exact source fragment.
- Compiler result statistics: fragment count, unique text count, memory hits, provider text count.

## Behavior example

Four fragments containing `Hello`, `Hello`, `World`, and `Again` become three unique provider texts. With a provider limit of two items, requests are issued as `[Hello, World]` and `[Again]`. A repeated run with translation memory makes zero provider calls for those cached entries.

## Validation

- compiler-core type check: passed
- translation-core type check: passed
- compiler-core build: passed
- translation-core build: passed
- compiler/provider integration tests: 3/3 passed
- optimization tests: 3/3 passed

## Next increment

Add persistent JSON/SQLite translation memory, project-level compiler mode in the UI, and parser diagnostics for unsupported Ren'Py constructs.
