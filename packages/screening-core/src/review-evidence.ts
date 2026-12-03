export type ReviewEvidenceSource="MANUAL_SINGLE"|"MANUAL_BATCH_CONFIRMED"|"AUTO_SUGGESTED"|"IMPORTED_RULE";

export const REVIEW_SOURCE_WEIGHT:Record<ReviewEvidenceSource,number>={
  MANUAL_SINGLE:1,
  MANUAL_BATCH_CONFIRMED:.2,
  AUTO_SUGGESTED:0,
  IMPORTED_RULE:0
};

export function reviewEvidenceWeight(source:ReviewEvidenceSource):number{
  const weight=REVIEW_SOURCE_WEIGHT[source];
  if(!Number.isFinite(weight))throw new Error(`Unsupported review evidence source: ${String(source)}`);
  return weight;
}

export function smoothedHistoryStrength(positive:number,negative:number):{posterior:number;sampleFactor:number;strength:number}{
  const total=positive+negative;
  const posterior=(positive+2)/(total+4);
  const sampleFactor=1-Math.exp(-total/6);
  return {posterior,sampleFactor,strength:posterior*sampleFactor};
}
