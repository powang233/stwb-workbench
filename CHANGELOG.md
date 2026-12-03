# Changelog

## 0.32.0 - 2026-11-05

### Added
- Secret-reference store abstraction and recursive credential redaction.
- `plugin:` Provider registration and creation contract.
- Monthly/project character quotas and estimated-cost budget gates.
- Data-sensitivity privacy policy for local, remote and experimental providers.
- Restricted request-template variables and safe simple JSONPath response extraction.

### Changed
- Workbench/UI 0.32.0, screening core 0.35.0 and translation core 0.5.0.

## 0.31.0 - 2026-11-05

### Added
- OpenAI `/v1/models` and Ollama `/api/tags` model discovery with AUTO fallback.
- Explicit OpenAI endpoint modes and context-window settings.
- Harness HTTP/STDIO/IPC, safe CLI and local model source configuration types.
- CLI validation preventing source text from entering command-line arguments.
- Provider configuration import/export without embedded plaintext secrets.
- Provider capability probe reports.

### Changed
- Workbench/UI 0.31.0, screening core 0.34.0 and translation core 0.4.0.

## 0.30.0 - 2026-11-05

### Added
- Experimental Bing/Google web providers through a controlled proxy boundary.
- Strict anonymous limits: 1500 characters, 10 items, concurrency 1 and 1200 ms spacing.
- Cache, one retry, CAPTCHA/HTML detection and rate-limit errors.
- Basic, advanced and team routing-policy primitives.
- Translation audit record generator without storing source text.

### Changed
- Anonymous web providers remain disabled by default and are blocked in team mode.
- Workbench/UI 0.30.0, screening core 0.33.0 and translation core 0.3.0.

## 0.29.0 - 2026-11-05

### Added
- Executable custom REST provider and runtime provider factory.
- Capability-aware request batching by item and character limits.
- Retryable-failure circuit breaker with configurable threshold and cooldown.
- Regression tests for batching and circuit opening.

### Changed
- Workbench and UI advanced to 0.29.0.
- Screening core advanced to 0.32.0.
- Translation core advanced to 0.2.0.

## 0.28.0 - 2026-11-05

### Added
- Translation Provider registry, capabilities, fallback router and unified errors.
- Azure Translator, Google Cloud Translation v2 and OpenAI-compatible providers.
- Ollama, LM Studio and DeepSeek Harness multi-mode loading descriptors.
- Experimental Bing/Google web translation entries, disabled by default.
- Provider management UI with model discovery, fallback selection and secret-handling warning.

### Changed
- Workbench and UI advanced to 0.28.0.
- Screening core advanced to 0.31.0.

## 0.27.0 - 2026-11-05

### Added
- GitHub Actions CI with locked dev-dependency installation, environment preflight, core tests, Vite build validation and release manifest generation.
- Fail-closed artifact staging and upload with required-file and minimum-size checks.
- Tag gate requiring `v<package-version>` consistency.
- Concurrency cancellation, job timeouts, minimal permissions and deterministic npm environment flags.

### Changed
- Workbench version advanced to 0.27.0.
- Screening core version advanced to 0.30.0.

## 0.26.0 - 2026-11-05

### Added
- Deterministic Vite/Vitest environment preflight with actionable failures.
- Locked CI installation command including development dependencies.
- Release checks for version consistency, required build outputs and SHA-256 manifest generation.
- Root packageManager declaration for npm 10.9.4.

### Changed
- Workbench version advanced to 0.26.0.
- Screening core version advanced to 0.29.0.

## 0.25.0 - 2026-11-05

### Added
- IndexedDB atomic persistence for committed conflict resolutions.
- Optimistic concurrency checks against workspace revision.
- Rules and conflict-resolution audit records written in the same read-write transaction.
- Cross-window workspace event after a successful conflict-resolution commit.

### Changed
- Workbench version advanced to 0.25.0.
- Screening core version advanced to 0.28.0.

## 0.24.0 - 2026-11-05

### Added
- Atomic UNKNOWN conflict-resolution transactions.
- Resolution audit records with actor, reason, timestamp, retained rules, disabled rules and blocker counts.
- Automatic rollback when the proposed resolution remains unpublishable.
- Input validation requiring reviewer identity and rationale.

### Changed
- Workbench version advanced to 0.24.0.
- Screening core version advanced to 0.27.0.

## 0.23.0 - 2026-11-05

### Added
- Rule-conflict reports mapped into the common review queue.
- BLOCKER conflicts mapped to HIGH risk and duplicate warnings to MEDIUM risk.
- Deterministic conflict resolution by retaining selected UNKNOWN rules and disabling losing rules.
- Revalidation after conflict resolution.

### Changed
- Workbench version advanced to 0.23.0.
- Screening core version advanced to 0.26.0.

## 0.22.0 - 2026-11-05

### Added
- Rule-conflict detection for enabled UNKNOWN override rules and project rules.
- BLOCKER conflicts for one selector/token resolving to different actions or roles.
- WARNING conflicts for duplicate equivalent rules.
- Publication gate through `assertRulesPublishable`.

### Changed
- Workbench version advanced to 0.22.0.
- Screening core version advanced to 0.25.0.

## 0.21.0 - 2026-11-05

### Added
- UNKNOWN structural fingerprints with normalized prefixes, strings, paths, numbers, assignments, quotes and brackets.
- Structural cluster metadata for audit and rule-review interfaces.
- Regression tests for same-structure clustering and different-structure separation.

### Changed
- Workbench version advanced to 0.21.0.
- Screening core version advanced to 0.24.0.

## 0.20.0 - 2026-11-05

### Added
- Translation provider proxy settings and structured model/MT requests.
- Translation-time person and terminology candidate review and glossary merge.
- Screening confidence diagnostics: margin, ambiguity and review recommendation.
- Screening regression snapshots and translation-unit ID drift detection.
- Golden screening corpus for Kirikiri, Ren'Py, JSON dialogue and mixed markup.

### Changed
- Workbench version advanced from 0.19.0 to 0.20.0.
- Screening core version advanced from 0.22.0 to 0.23.0.

### Validation
- TypeScript core build is required before fixture generation.
- Golden snapshots are regenerated with `npm run fixtures:core` and checked by `fixtures.test.ts`.
