# STWB Compiler Upgrade 0.44

## Added

- Browser-safe `@stwb/task-protocol` package with protocol versioning.
- Compiler task request, snapshot, progress, diagnostics, output, failure, and cancellation contracts.
- Runtime request validation for protocol version, language, provider, target language, and source files.
- `CompilerTaskRunner` implementing QUEUED -> COMPILING -> TRANSLATING -> VALIDATING -> COMPLETED lifecycle.
- Cancellation using `AbortController` and propagation to Provider requests.
- Progress events, terminal events, unknown-provider failure handling, and structural validation before outputs are released.
- Browser `taskApi.js` client for create, get, and cancel endpoints under `/api/v1/compiler-tasks`.

## HTTP contract

- `POST /api/v1/compiler-tasks`
- `GET /api/v1/compiler-tasks/:taskId`
- `POST /api/v1/compiler-tasks/:taskId/cancel`

The protocol types are transport-neutral and can be used over REST, IPC, or the DeepSeek Harness plugin bridge.

## Validation

- task-protocol type check and build: passed
- compiler-core type check and build: passed
- translation-core type check and build: passed
- screening-core build: passed
- workbench UI production build: passed
- task protocol tests: 2/2 passed
- compiler task runner tests: 3/3 passed

## Next increment

Implement a concrete Node HTTP/IPC adapter with persistent task snapshots, resume checkpoints, and event streaming through Server-Sent Events.
