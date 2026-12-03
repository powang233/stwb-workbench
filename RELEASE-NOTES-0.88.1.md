## STWB Workbench 0.88.1

### Release artifact correctness
- Rebuilt all distributable output from current source, including screening-core and workbench-ui.
- Added `clean:dist` so stale compiled files cannot survive a release build.
- Added `verify:dist` with source-specific markers for unknown clustering, entity candidates, semicolon scoring, structural validation, hard-rule precedence, UI core bundling, and injected application version.
- `release:stage` now runs the complete release check and clean build before creating an artifact.
- The release fails if the UI bundle does not contain both version `0.88.1` and the current `{IDENT}` clustering marker.
