/** Single source of truth for generic resource/path recognition. Engine-specific
 * extensions should be supplied by a KnowledgePack instead of copied into scorers. */
export const GENERIC_RESOURCE_EXTENSIONS = [
  "png","jpg","jpeg","gif","webp","svg",
  "ogg","wav","mp3","flac","mp4","webm",
  "ttf","otf","json","txt","ks","tjs","rpy","js","ts"
] as const;

const EXTENSION_SOURCE = GENERIC_RESOURCE_EXTENSIONS.join("|");
export const RESOURCE_EXTENSION_SOURCE = `(?:${EXTENSION_SOURCE})`;

export function resourceLikeRegex(flags="iu"):RegExp {
  return new RegExp(`(?:[A-Za-z]:[\\\\/]|(?:^|\\s)(?:\\.{1,2}[\\\\/]|[\\\\/])\\S+|\\.(?:${EXTENSION_SOURCE})\\b)`,flags);
}

export function pathOrResourceNameRegex(flags="giu"):RegExp {
  return new RegExp(`(?:[A-Za-z]:[\\\\/]|\\.\\.?[\\\\/])[^\\s"'<>|]+|[\\w.-]+\\.(?:${EXTENSION_SOURCE})\\b`,flags);
}
