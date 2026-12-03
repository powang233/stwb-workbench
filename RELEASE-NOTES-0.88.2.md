## STWB Workbench 0.88.2

### Cross-line speaker-dialogue commands
- `speaker-dialogue` templates now bind a command line such as `#say 杏,` to a quoted dialogue beginning on the next non-empty line.
- One-character speakers receive explicit `SPEAKER` evidence instead of relying on name length.
- Multi-line dialogue inside `「...」` becomes one semantic dialogue range, with command syntax, bridge whitespace, and quote boundaries protected separately.
- Same-line `#say 夕莉,「……みんなで？」` behavior is retained.
- Safety limits: at most two bridge line breaks, eight dialogue line breaks, and 4000 characters before the closing quote.
