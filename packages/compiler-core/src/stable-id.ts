export function stableHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function stableUnitId(language: string, nodeStart: number, kind: string): string {
  return `TU_${stableHash(`${language}:${nodeStart}:${kind}`)}`;
}

export function stableFragmentId(unitId: string, partIndex: number, source: string): string {
  return `TF_${stableHash(`${unitId}:${partIndex}:${source}`)}`;
}
