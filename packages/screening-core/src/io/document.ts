import type { DocumentEncoding, DocumentMetadata, SourceDocument } from "../types.js";

const LEGACY_ENCODINGS = ["shift_jis", "euc-jp", "gbk", "big5"] as const;

// Judges which legacy (non-Unicode) decoding of a byte buffer is the most
// plausible by favouring common CJK/kana/punctuation glyphs and penalising the
// rare/private/compatibility code points that mojibake tends to produce. The
// exact bytes are never inspected, so this stays generic across encodings and
// projects.
function legacyDecodeScore(text: string): number {
  let score = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x80) continue; // ASCII is neutral: both code and prose use it.
    if (cp === 0xfffd) { score -= 4; continue; }
    if (
      (cp >= 0x3040 && cp <= 0x30ff) || // Hiragana / Katakana
      (cp >= 0x4e00 && cp <= 0x9fff) || // CJK Unified Ideographs
      (cp >= 0x3400 && cp <= 0x4dbf) || // CJK Extension A
      (cp >= 0x3000 && cp <= 0x303f) || // CJK punctuation
      (cp >= 0xff00 && cp <= 0xffef) || // Fullwidth forms
      (cp >= 0x2010 && cp <= 0x2027) || // dashes, quotes, ellipsis
      cp === 0x00b7                    // middle dot
    ) {
      score += 1;
    } else {
      // Private use, compatibility ideographs, surrogates and control chars are
      // strong indicators that this decoding is wrong.
      score -= 2;
    }
  }
  return score;
}

function decodeLegacy(bytes: Uint8Array): { encoding: DocumentEncoding; text: string } | null {
  let best: { encoding: DocumentEncoding; text: string; score: number } | null = null;
  for (const enc of LEGACY_ENCODINGS) {
    try {
      const text = new TextDecoder(enc, { fatal: true }).decode(bytes);
      const score = legacyDecodeScore(text);
      if (best === null || score > best.score) best = { encoding: enc, text, score };
    } catch {
      // The byte stream is not valid in this encoding.
    }
  }
  return best === null ? null : { encoding: best.encoding, text: best.text };
}

export function detectMetadata(text: string, encoding: DocumentMetadata["encoding"] = "utf8"): DocumentMetadata {
  const crlf = (text.match(/\r\n/g) ?? []).length;
  const noCrlf = text.replace(/\r\n/g, "");
  const lf = (noCrlf.match(/\n/g) ?? []).length;
  const cr = (noCrlf.match(/\r/g) ?? []).length;
  const kinds = Number(crlf > 0) + Number(lf > 0) + Number(cr > 0);
  const newline = kinds === 0 ? "NONE" : kinds > 1 ? "MIXED" : crlf ? "CRLF" : lf ? "LF" : "CR";
  return { encoding, newline, finalNewline: /(?:\r\n|\r|\n)$/.test(text), bom: encoding === "utf8-bom" };
}

export function decodeDocument(bytes: Uint8Array, sourceName?: string): SourceDocument {
  let encoding: DocumentEncoding = "utf8";
  let view = bytes;
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    encoding = "utf8-bom"; view = bytes.slice(3);
  } else if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    encoding = "utf16le"; view = bytes.slice(2);
  } else if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    encoding = "utf16be"; view = bytes.slice(2);
  }
  let text: string;
  if (encoding === "utf8" || encoding === "utf8-bom") {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(view);
    } catch {
      // The buffer is not valid UTF-8. Probe the common East Asian legacy
      // encodings before falling back to a lossy decode, otherwise GBK /
      // Shift-JIS / EUC-JP files turn into mojibake and spawn featureless
      // UNKNOWN segments.
      const legacy = decodeLegacy(view);
      if (legacy !== null) {
        encoding = legacy.encoding;
        text = legacy.text;
      } else {
        // A damaged file must not abort a multi-file scan. Decode lossily so the
        // file remains visible and reviewable instead of rejecting the batch.
        text = new TextDecoder("utf-8", { fatal: false }).decode(view);
      }
    }
  } else {
    text = new TextDecoder(encoding === "utf16le" ? "utf-16le" : "utf-16be", { fatal: false }).decode(view);
  }
  return { text, metadata: detectMetadata(text, encoding), ...(sourceName ? { sourceName } : {}) };
}

export function encodeDocument(text: string, metadata: DocumentMetadata): Uint8Array {
  if (metadata.encoding === "utf16le") {
    const out = new Uint8Array(2 + text.length * 2); out[0] = 0xff; out[1] = 0xfe;
    const dv = new DataView(out.buffer);
    for (let i = 0; i < text.length; i++) dv.setUint16(2 + i * 2, text.charCodeAt(i), true);
    return out;
  }
  if (metadata.encoding === "utf16be") {
    const out = new Uint8Array(2 + text.length * 2); out[0] = 0xfe; out[1] = 0xff;
    const dv = new DataView(out.buffer);
    for (let i = 0; i < text.length; i++) dv.setUint16(2 + i * 2, text.charCodeAt(i), false);
    return out;
  }
  const body = new TextEncoder().encode(text);
  if (metadata.encoding === "utf8") return body;
  if (metadata.encoding !== "utf8-bom") return body; // legacy encodings: best-effort UTF-8 output
  const out = new Uint8Array(body.length + 3); out.set([0xef, 0xbb, 0xbf]); out.set(body, 3); return out;
}