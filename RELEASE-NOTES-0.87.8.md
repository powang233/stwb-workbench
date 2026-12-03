## STWB Workbench 0.87.8

### Default package contract repair
- Translation mode now retains sourceText and classified segments required by applyTranslations, UNKNOWN review, entity extraction and command-impact preview.
- Summary mode remains the only intentionally stripped, non-executable output.
- Added regression coverage for default translation and summary contracts.

### UI repair
- Version display is injected from workbench-ui/package.json at build time.
- Header uses adaptive height and padding so wrapped controls do not overlap content.
- At 900px and below the fixed sidebar becomes a horizontal, scrollable navigation row.
- Main content scrolls instead of silently clipping wide controls and tables.

### Hygiene
- Removed the obsolete rules.ts.tmp source artifact.
