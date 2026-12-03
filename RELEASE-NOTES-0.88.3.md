## STWB Workbench 0.88.3

### Script-aware multiline command assembly
- Added conservative continuation assembly for scenario knowledge packs only.
- A command is continued only when the previous line has an explicit continuation signal such as a trailing comma, backslash, operator, unclosed bracket, or unclosed ASCII quote.
- Continuation lines must be indented or begin with structural punctuation; ordinary natural-language lines remain independent.
- Natural dialogue openers `「`, `『`, and `“` are never consumed by the generic continuation suppressor. Speaker-dialogue templates continue to handle those semantically.
- Programming/data/markup packs remain line- and grammar-oriented and do not use scenario continuation assembly.
- Limits: eight continuation lines and 4000 characters.
