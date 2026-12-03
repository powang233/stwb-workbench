# STWB Workbench 1.0.38 - Post-Save Navigation Safety

## Fixed
- Save now records whether newer edits appeared while the captured snapshot was being written.
- Navigation and destructive workspace operations wait for the save and then refuse to proceed if the completed save is already stale.
- Users must save the newer edits before switching, closing, deleting, importing, exporting, renaming, or clearing workspace data.
- The stale-save flag resets when the newer version is successfully saved or the runtime session is reset.

## Effect
- Waiting for an in-progress save can no longer be mistaken for proof that all current edits were persisted.
- Edits made during save are protected from immediate project switching or workspace deletion.

## Verification
- workspaceStore.js JavaScript syntax check passes.
- coreAdapter.js JavaScript syntax check passes.
- Post-save navigation safety assertions pass.
- Release ZIP integrity check passes.
- Full dependency-driven TypeScript/JSX checks were unavailable in this sandbox run.
