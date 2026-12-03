# STWB Compiler Upgrade 0.41

## Completed integration

- Added `translation-core/src/compiler-adapter.ts`.
- Compiler TIR fragments are converted to the existing `TranslationRequest.texts` provider contract.
- Providers receive only natural-language fragments, never Ren'Py commands, labels, interpolation variables, or text tags.
- Provider results are mapped back by fragment ID and deterministically reassembled into the original script.
- Added `validateCompiledOutput()` structural validation for node count, node type, commands, labels, and protected syntax.
- Added explicit rejection when a provider returns a translation count that differs from the compiler fragment count.
- Upgraded `@stwb/translation-core` to 0.6.0 and added its workspace dependency on `@stwb/compiler-core` 0.40.0.

## Working end-to-end path

```text
Ren'Py source
  -> parseRenpy()
  -> buildTranslationIr()
  -> createTranslationRequest()
  -> TranslationProvider.translate()
  -> fragment ID mapping
  -> applyTranslations()
  -> validateCompiledOutput()
  -> restored Ren'Py source
```

## Validation status

Passed:

- compiler-core type check
- compiler-core unit tests: 4/4
- compiler-core build
- translation-core type check
- translation-core build
- compiler/provider integration tests: 3/3

The older translation-core source used `exactOptionalPropertyTypes: true` while constructing optional properties with explicit `undefined`. To restore compilation without rewriting every legacy provider in this increment, translation-core temporarily sets `exactOptionalPropertyTypes: false`; `strict` and `noUncheckedIndexedAccess` remain enabled. A later cleanup should conditionally omit undefined fields and re-enable the option.

## Next increment

- Add batching constrained by provider `maxBatchItems` and `maxCharactersPerRequest`.
- Add retry-safe fragment IDs and translation memory deduplication.
- Connect compiler mode to the workbench UI while preserving screening mode as fallback.
