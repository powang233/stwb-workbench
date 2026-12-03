## STWB Workbench 0.90.2

### Self-learning model architecture, phase 3: active output reconstruction
- Added `buildActiveAnchorPackage` to rebuild executable screening output from an explicitly activated model revision.
- Rebuilds translation units, protected placeholders, protected text, statistics, diagnostics, and active revision metadata from learned cloned segments.
- Validates lossless segment recomposition, translation-unit/segment offsets and source equality, and source structural fingerprint preservation before returning an active package.
- Returns a baseline-versus-active diff for translation units, protected items, and changed segments.
- Refuses reconstruction when source text, shadow report, or active revision is missing, or when active/shadow revisions differ.
- Baseline packages remain unchanged and continue to support immediate rollback.
