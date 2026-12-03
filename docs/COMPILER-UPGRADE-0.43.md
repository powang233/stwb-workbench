# STWB Compiler Upgrade 0.43

## Added

- Persistent atomic JSON translation memory through the Node-only `@stwb/translation-core/json-memory` subpath.
- Parser diagnostics for unsupported syntax, unterminated strings, and sources with no translatable text.
- Project compiler API that accepts a file list, compiles `.rpy` files, aggregates diagnostics, and counts translation fragments.
- Workbench `编译模式` page showing editable Ren'Py source, AST metrics, diagnostics, and the exact pure-language model payload.
- Browser-safe package boundary: Node filesystem translation memory is excluded from the main browser bundle.

## Validation

- compiler-core type check: passed
- translation-core type check: passed
- compiler-core build: passed
- translation-core build: passed
- screening-core build: passed
- workbench UI production build: passed
- project diagnostics tests: 2/2 passed
- JSON persistence test: 1/1 passed

## Known boundary

The new UI page is a compiler preview and diagnostics surface. It does not yet invoke a configured Provider from the browser. Provider execution should remain behind the DeepSeek Harness/backend boundary so secrets and filesystem translation memory are not bundled into the React client.
