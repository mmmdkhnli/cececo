/**
 * Turns a pasted YouTube or Vimeo link (watch page, short link, Shorts, live, or an embed URL)
 * into the player URL used in an <iframe>, or null when the link isn't a recognised video.
 */
export function toVideoEmbedUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.)/, "");
  const parts = url.pathname.split("/").filter(Boolean);

  let youtubeId: string | null = null;
  if (host === "youtu.be") youtubeId = parts[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (parts[0] === "watch") youtubeId = url.searchParams.get("v");
    else if (["embed", "shorts", "live", "v"].includes(parts[0] ?? "")) youtubeId = parts[1] ?? null;
  }
  if (youtubeId && /^[\w-]{6,20}$/.test(youtubeId)) {
    return `https://www.youtube-nocookie.com/embed/${youtubeId}`;
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const idIndex = parts.findIndex((p) => /^\d+$/.test(p));
    if (idIndex === -1) return null;
    const id = parts[idIndex];
    // Unlisted videos carry a privacy hash, either as the next path segment or as ?h=.
    const hash = url.searchParams.get("h") ?? (/^[\da-f]{6,}$/i.test(parts[idIndex + 1] ?? "") ? parts[idIndex + 1] : null);
    return `https://player.vimeo.com/video/${id}${hash ? `?h=${hash}` : ""}`;
  }

  return null;
}

/** Whether an iframe src is one this site produced from `toVideoEmbedUrl`. */
export function isAllowedVideoEmbedSrc(src: string) {
  return src.startsWith("https://www.youtube-nocookie.com/embed/") || src.startsWith("https://player.vimeo.com/video/");
}
