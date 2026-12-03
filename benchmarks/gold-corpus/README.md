# STWB Gold Corpus v1

JSONL fields:
- `id`: stable sample id
- `project`: corpus group
- `documentId`: source document
- `line`: original script line
- `expected`: `TEXT`, `COMMAND`, `RESOURCE`, `ENTITY`, `COMMENT`, or `AMBIGUOUS`
- `text`: expected translatable span when applicable
- `start` / `end`: UTF-16 offsets in `line`
- `tags`: structural features

Run:

```bash
npm run benchmark:gold
```
