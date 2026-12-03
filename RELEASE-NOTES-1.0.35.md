# STWB Workbench 1.0.35 - In-Flight Save Unload Guard

## Fixed
- Browser unload protection now remains active while an IndexedDB save is in progress, even when the current project is otherwise clean.
- Closing or refreshing the tab during a manual save now triggers the browser's leave-page warning.
- The unload listener updates when `isSaving` changes.

## Effect
- A user cannot silently terminate the tab while the single-flight save is still writing or refreshing workspace metadata.
- Existing dirty-project and active-translation-task protections remain unchanged.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- In-flight save unload-guard assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
