import type { DiagnosticReport, ScreeningPackage } from "./types.js";
export function buildDiagnosticReport(pkg:ScreeningPackage):DiagnosticReport{
  const protectionKinds:Record<string,number>={};for(const p of Object.values(pkg.placeholders))protectionKinds[p.kind]=(protectionKinds[p.kind]??0)+1;
  return {version:1,summary:{segments:pkg.stats.segments,translationUnits:pkg.stats.translationUnits,protectedItems:pkg.stats.protectedItems,unknownSegments:pkg.stats.labelCounts.UNKNOWN},labelCounts:pkg.stats.labelCounts,protectionKinds,reasonCounts:pkg.stats.reasonCounts,unknownSamples:pkg.stats.unknownSamples,discoveredRules:pkg.discoveredProfile.rules,messages:pkg.diagnostics};
}
