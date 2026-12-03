/**
 * Returns true when a segment contains no semantic text, only Unicode
 * punctuation/symbol characters (surrounding whitespace is ignored).
 *
 * These fragments are losslessly preserved by the segmenter, but they must
 * never become translation candidates or UNKNOWN review evidence.
 */
export function isPunctuationOnly(raw:string):boolean{
  const value=raw.trim();
  return value.length>0&&/^[\p{P}\p{S}]+$/u.test(value);
}
