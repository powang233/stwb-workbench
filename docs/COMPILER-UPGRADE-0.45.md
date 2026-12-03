# STWB Compiler Upgrade 0.45

## Added

- Node HTTP task server package `@stwb/task-server`.
- REST endpoints for task creation, retrieval, and cancellation.
- Server-Sent Events endpoint at `GET /api/v1/compiler-tasks/:taskId/events`.
- Atomic persistent task snapshot store.
- Serialized snapshot writes to prevent concurrent temporary-file rename races.
- Startup interruption recovery: unfinished tasks become retryable `PROCESS_INTERRUPTED` failures after backend restart.
- 10 MiB default request-body limit and CORS support for the standalone React workbench.

## API

- `POST /api/v1/compiler-tasks`
- `GET /api/v1/compiler-tasks/:taskId`
- `POST /api/v1/compiler-tasks/:taskId/cancel`
- `GET /api/v1/compiler-tasks/:taskId/events`

## Validation

- task-server type check: passed
- task-server build: passed
- HTTP create/execute/persist/retrieve integration test: 1/1 passed
- workbench UI production build remains passed

## Security boundary

The server binds to `127.0.0.1` by default. Provider credentials and persistent memories stay in the Harness/backend process. Exposing the service to a LAN requires an explicit host setting and should be paired with authentication in a later increment.
