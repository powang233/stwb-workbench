# STWB 0.47.0 - Generic compiler-style screening

## Architecture
- Upgrades screening-core with a generic parameterized command parser.
- Keeps unknown-script discovery instead of limiting compilation to Ren\'Py.
- Treats named parameters as order-independent and models missing parameters as optional cardinality.
- Promotes discovered parameter schemas into executable, data-only project knowledge packs.

## Recognition
- Supports named, positional, and flag arguments.
- Preserves quoted values containing spaces and commas, nested brackets, and resource paths.
- Infers parameter roles such as TEXT, SPEAKER, TERM, and PROTECTED.
- A newly observed parameter is localized as an unknown parameter without invalidating the complete command.

## Compatibility fixes
- Corrects translation-unit UI binding from sourceText to source.
- Allows Authorization in task-server CORS preflight.
