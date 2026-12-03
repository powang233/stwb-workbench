## STWB Workbench 0.92.3

### Project-wide impact truth and queue/history separation
- Active-learning impact aggregation now uses the exact executable `normalizedShape`, matching learned override execution.
- Every UNKNOWN review item receives project-wide executable match count, affected-file count, and local-card match count.
- Review cards display `全项目 N 项 · M 文件`; the impact panel explains project-wide versus local-cluster scope before approval.
- Initial project analysis, learning rescans, and project reanalysis all annotate the same project-impact fields.
- The review UI now separates `当前队列` from `学习历史`, so automatically resolved historical cards no longer inflate the current queue count.
- Added a two-file regression proving one normalized-shape review reports four project matches and reduces UNKNOWN by four.
