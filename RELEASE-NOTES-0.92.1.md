## STWB Workbench 0.92.1

### Cluster-review propagation repair
- Fixed learned NORMALIZED_SHAPE rules generated from cluster reviews using the display structural fingerprint instead of the executable member normalized shape.
- Cluster cards still display the richer structural fingerprint, but review rules now store the exact normalized shape consumed by `matchingUnknownOverride`.
- A single cluster decision now reclassifies every matching UNKNOWN segment across the project rescan.
- Added regression and direct compiled-dist checks proving a three-item positional-command cluster drops UNKNOWN from 3 to 0.
