/**
 * Helpers for lesson / practical-video playback.
 *
 * Content can be provided either as a link (YouTube, Vimeo or a direct MP4) or
 * as an uploaded file. These helpers keep the player components honest: the
 * hardcoded placeholder video that used to be shown for every lesson is gone.
 */

const YOUTUBE_RE =
  /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/;
const VIMEO_RE = /vimeo\.com\/(?:video\/)?(\d+)/;

export function getYouTubeVideoId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(YOUTUBE_RE);
  return match ? match[1] : null;
}

export function getVimeoVideoId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(VIMEO_RE);
  return match ? match[1] : null;
}

export function getEmbedUrl(url?: string | null): string | null {
  const youtubeId = getYouTubeVideoId(url);
  if (youtubeId) {
    return `https://www.youtube.com/embed/${youtubeId}?rel=0`;
  }
  const vimeoId = getVimeoVideoId(url);
  if (vimeoId) {
    return `https://player.vimeo.com/video/${vimeoId}`;
  }
  return null;
}

/** Media URL to use for a lesson-like object (uploaded file wins over a link). */
export function getVideoSource(item: { video_file?: string | null; video_url?: string | null }): string | null {
  return item.video_file || item.video_url || null;
}

/** Thumbnail/cover URL (uploaded file wins over a link). */
export function getImageSource(item: {
  cover_image?: string | null;
  thumbnail?: string | null;
  thumbnail_url?: string | null;
}): string | null {
  return item.cover_image || item.thumbnail || item.thumbnail_url || null;
}
