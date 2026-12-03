## STWB Workbench 0.91.0

### Active-learning review scheduler
- Added six-dimensional sample prioritization: rule disagreement, threshold uncertainty, project impact, structural novelty, role-entropy growth, and competing-subcluster discrimination gain.
- Hard conflicts always sort first.
- Uncertainty combines distance to the actual decision threshold, classification margin, and ambiguity.
- Impact emphasizes affected-file coverage over raw duplicate count.
- Novelty separately tracks unseen command tokens, layouts, quote/container structures, and line policies.
- Entropy growth combines role-entropy delta and new-counterexample ratio.
- Discrimination gain prioritizes samples that can separate competing subclusters.
- Every selected sample includes score breakdown and human-readable selection reasons.
- Deterministic diversity caps limit one command to 20% and one file to 10% of a batch; hard conflicts bypass caps.
- Supports explicit review batch sizes such as 20, 50, or 100.
