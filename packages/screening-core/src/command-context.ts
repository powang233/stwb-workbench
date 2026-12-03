/** Distinguishes an actual command/assignment line from natural prose that merely
 * mentions key=value. A bare assignment is command context only at line start. */
export function hasCommandContext(text:string):boolean {
  const trimmed=text.trim();
  if(/^[@#$\\][A-Za-z_]/u.test(trimmed))return true;
  return /^[\p{L}_$][\w$.-]*\s*=\s*\S/u.test(trimmed);
}
