## STWB Workbench 0.90.4

### Project-conditioned self-learning knowledge
- Added deterministic project script signatures covering file extensions, command vocabulary, argument layouts, quote/container distribution, inline versus multiline command ratios, assignment density, language scripts, and sample counts.
- Knowledge packs may now declare source project, source signature, and portability: PROJECT_ONLY, PROJECT_FAMILY, CROSS_PROJECT_CANDIDATE, or GLOBAL_VERIFIED.
- Added weighted project compatibility scoring. Command layout and slot-language distribution carry the highest weight; file extensions carry only 5%.
- Cross-project assessment returns REJECT, OBSERVE_ONLY, SHADOW_ONLY, REVIEW_REQUIRED, or PROJECT_NATIVE and caps transferred evidence weight at 0.20.
- PROJECT_ONLY knowledge is rejected outside its source project even when command names look similar.
- Compatible portable knowledge remains REVIEW_REQUIRED and needs at least two independent target-project evidences before activation.
- The screening pipeline suppresses shadow execution for rejected or observe-only cross-project knowledge and returns the transfer assessment for UI explanation.
