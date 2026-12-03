# STWB Compiler Upgrade 0.46

## Added

- Full workbench task controls in `编译模式`: submit, live SSE progress, cancel, diagnostics, failure display, and `.rpy` result download.
- Configurable backend URL, Provider ID, target language, and Bearer Token fields.
- Bearer authentication for REST and SSE endpoints.
- Origin allowlist support for the standalone workbench.
- Runnable `stwb-task-server` CLI and `npm run start:server` entrypoint.
- Environment-based Provider and server configuration.

## Server environment

- `STWB_HOST`, default `127.0.0.1`
- `STWB_PORT`, default `4178`
- `STWB_BEARER_TOKEN`
- `STWB_ALLOWED_ORIGINS`
- `STWB_TASK_STORE`
- `STWB_PROVIDER_ID`
- `STWB_PROVIDER_ENDPOINT`
- `STWB_PROVIDER_MODEL`
- `STWB_PROVIDER_API_KEY`

## Validation

- task-server type check: passed
- task-server build: passed
- workbench production build: passed
- Vite browser bundle: 114 modules, 377.90 kB JavaScript, 114.69 kB gzip

## Current operation

The CLI currently creates one Provider from environment configuration. The UI Provider ID must match `STWB_PROVIDER_ID`. DeepSeek Harness can expose an OpenAI-compatible endpoint and use `openai-compatible`, or a dedicated adapter can be added next.
