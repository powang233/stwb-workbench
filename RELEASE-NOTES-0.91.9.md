## STWB Workbench 0.91.9

### Unified review queue and active-learning ranking
- Removed the separate Active Learning navigation entry and duplicate review surface.
- Active learning now acts only as a ranking layer over the single canonical review queue.
- Added `信息价值优先` to the canonical queue sort selector.
- Real review items resolve their active-learning score through exact document/segment occurrence evidence.
- Queue cards display an information-value badge when active-learning evidence is available.
- A review item is decided once in the canonical queue; that decision feeds learning and rescanning without a second review.
