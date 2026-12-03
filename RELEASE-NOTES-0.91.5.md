## STWB Workbench 0.91.5

### Chinese review labels and decision color semantics
- Replaced raw queue kind names with Chinese labels: 单项未知、相似项聚类、语法候选、语法漂移、未知参数.
- Replaced raw risk values HIGH/MEDIUM/LOW with 高风险/中风险/低风险 and red/amber/green colors.
- Replaced raw decision actions CLASSIFY_UNKNOWN/PROTECT_UNKNOWN/KEEP_UNKNOWN with 归类为正文/保护且不翻译/保持未知.
- Reviewed cards now use decision-specific visual semantics: blue for translatable text, orange for protected content, and gray for retained unknown.
- Selected-item borders remain blue while unselected reviewed cards retain their decision-colored border.
- The current-decision detail panel uses the same action color as the queue card.
