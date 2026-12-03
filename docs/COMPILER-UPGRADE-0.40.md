# STWB Compiler Upgrade 0.40

## Implemented foundation

- Added `@stwb/compiler-core`.
- Added a Ren'Py parser that classifies labels, commands, dialogue, menu choices, code, comments, and blank lines.
- Command parsing accepts omitted, optional, reordered, flag, positional, and `name=value` parameters.
- Added Translation IR (TIR) with fragment-level extraction.
- Ren'Py interpolation (`[name]`), text tags (`{color=...}`), and escapes are retained in the AST and excluded from the model payload.
- Added deterministic backfill by fragment ID.
- Added regression tests covering optional parameters, pure-language payloads, protected syntax restoration, and menu extraction.

## Pipeline

```text
Ren'Py source
  -> parseRenpy()
  -> ScriptAst
  -> buildTranslationIr()
  -> getModelPayload()       # only natural-language fragments
  -> translation provider
  -> applyTranslations()
  -> restored Ren'Py source
```

## Validation completed

```bash
npm run check:compiler
npm run test:compiler
npm run build:compiler
```

All compiler-core checks pass. The legacy screening, translation, and UI packages remain present and have not yet been migrated to compiler-core.

## Next integration step

1. Add a compiler adapter to `translation-core` that maps `TranslationFragment.source` to provider requests.
2. Add structural validation after `applyTranslations()`.
3. Add project-level parser selection and keep the old screening pipeline as a fallback.
4. Migrate the workbench UI to display AST node types and translation fragments.
