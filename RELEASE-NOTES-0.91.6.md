## STWB Workbench 0.91.6

### Review-label render-path repair
- Connected `kindLabel`, `riskLabel`, and `actionLabel` to the actual `x.kind`, `x.risk`, and `x.decision.action` render paths used by the real review queue.
- Removed the remaining raw enum render expressions from `ProjectPages.jsx`.
- Preserved fallback behavior for unknown future enum values.
- Rebuilt the UI bundle and verified Chinese review-kind, risk, and decision strings are present in the production artifact.
