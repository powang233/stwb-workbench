# STWB Workbench 0.93.0 - Learning Reliability Foundation

## Fixed
- Batch review evidence now consistently uses `MANUAL_BATCH_CONFIRMED`.
- Unknown evidence-source values fail fast instead of contaminating confidence calculations with `NaN`.
- A generic protect decision no longer invents `DATA_ASSIGNMENT` when no reliable semantic role exists.

## Learning improvements started
- Explicit semantic-role learning remains available while ambiguous protect decisions are kept out of intent history.
- Added regression coverage for evidence validation and ambiguous protect decisions.
- Added Workbench UI tests to the root test and UI verification gates.

## Verification
- Screening-core TypeScript check passes.
- Targeted evidence and command-intent tests pass.
- Review learning lifecycle and atomic batch-review tests pass.
- Production Vite UI build passes.

## Known follow-up
- Build output is about 535 kB minified and still triggers Vite's 500 kB chunk-size warning.
- Next learning phase: context fingerprints, explicit negative examples, risk tiers, and exception-only review queues.
