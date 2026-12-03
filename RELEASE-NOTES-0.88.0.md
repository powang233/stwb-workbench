## STWB Workbench 0.88.0

### Similar UNKNOWN review merging
- Added a positional-command structural canonicalizer for punctuation-led commands such as `*,map504b,800`.
- Positional identifier values normalize to `{IDENT}` and numeric values to `{NUMBER}`.
- Commands with the same delimiter layout and parameter type sequence now share one UNKNOWN cluster even when identifier parameters differ.
- Structural safety is retained: different separators, parameter counts, parameter types, assignment syntax, quote layout, and bracket layout remain separate.
- Added regression coverage proving `*,map504b,800` and `*,map010,800` merge into one two-item cluster.
