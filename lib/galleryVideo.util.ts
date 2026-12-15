export function isYoutubeVideoUrl(url: string): boolean {
  const u = url.trim().toLowerCase();
  return (
    u.includes('youtube.com/') ||
    u.includes('youtu.be/') ||
    u.includes('youtube-nocookie.com/')
  );
}

export function getYouTubeVideoId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.includes('youtube.com/watch?v=')) {
    return trimmed.split('v=')[1]?.split('&')[0] ?? null;
  }
  if (trimmed.includes('youtu.be/')) {
    return trimmed.split('youtu.be/')[1]?.split('?')[0] ?? null;
  }
  if (trimmed.includes('youtube.com/shorts/')) {
    return trimmed.split('/shorts/')[1]?.split('?')[0] ?? null;
  }
  if (trimmed.includes('youtube.com/embed/')) {
    return trimmed.split('/embed/')[1]?.split('?')[0] ?? null;
  }
  return null;
}

export function getYouTubeEmbedUrl(url: string): string | null {
  const videoId = getYouTubeVideoId(url);
  return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
}

export function youTubeThumbnailUrl(videoId: string, quality: 'hq' | 'mq' = 'hq'): string {
  const file = quality === 'hq' ? 'hqdefault.jpg' : 'mqdefault.jpg';
  return `https://img.youtube.com/vi/${videoId}/${file}`;
}

export function directGalleryVideoUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed || getYouTubeEmbedUrl(trimmed) || !/^https?:\/\//i.test(trimmed)) return '';
  if (isYoutubeVideoUrl(trimmed)) return '';
  return trimmed;
}

/** Accept any http(s) video page or file URL from admin (YouTube, Vimeo, Cloudinary, direct MP4, etc.). */
export function normalizeProductVideoLink(raw: string): string {
  let trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) trimmed = `https:${trimmed}`;
  if (!/^https?:\/\//i.test(trimmed)) trimmed = `https://${trimmed}`;
  return trimmed;
}

export function isValidProductVideoLink(raw: string): boolean {
  const normalized = normalizeProductVideoLink(raw);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getVimeoVideoId(url: string): string | null {
  const trimmed = url.trim();
  const match =
    trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/i) ||
    trimmed.match(/player\.vimeo\.com\/video\/(\d+)/i);
  return match?.[1] ?? null;
}

export function getVimeoEmbedUrl(url: string): string | null {
  const id = getVimeoVideoId(url);
  return id ? `https://player.vimeo.com/video/${id}` : null;
}

export function getTikTokEmbedUrl(url: string): string | null {
  const match = url.trim().match(/tiktok\.com\/@[^/]+\/video\/(\d+)/i);
  return match?.[1] ? `https://www.tiktok.com/embed/v2/${match[1]}` : null;
}

export function getInstagramEmbedUrl(url: string): string | null {
  const trimmed = url.trim();
  const reel = trimmed.match(/instagram\.com\/reel\/([^/?#]+)/i);
  if (reel?.[1]) return `https://www.instagram.com/reel/${reel[1]}/embed`;
  const post = trimmed.match(/instagram\.com\/p\/([^/?#]+)/i);
  if (post?.[1]) return `https://www.instagram.com/p/${post[1]}/embed`;
  return null;
}

export function getFacebookEmbedUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!/facebook\.com|fb\.watch/i.test(trimmed)) return null;
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(trimmed)}&show_text=false&width=560`;
}

export function getTwitterEmbedUrl(url: string): string | null {
  const match = url.trim().match(/(?:twitter\.com|x\.com)\/[^/]+\/status\/(\d+)/i);
  return match?.[1] ? `https://platform.twitter.com/embed/Tweet.html?id=${match[1]}` : null;
}

export function getDailymotionEmbedUrl(url: string): string | null {
  const match = url.trim().match(/dailymotion\.com\/video\/([a-zA-Z0-9]+)/i);
  return match?.[1] ? `https://www.dailymotion.com/embed/video/${match[1]}` : null;
}

/** Iframe embed URL when the platform supports it; otherwise null. */
export function getVideoEmbedUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  return (
    getYouTubeEmbedUrl(trimmed) ||
    getVimeoEmbedUrl(trimmed) ||
    getTikTokEmbedUrl(trimmed) ||
    getInstagramEmbedUrl(trimmed) ||
    getFacebookEmbedUrl(trimmed) ||
    getTwitterEmbedUrl(trimmed) ||
    getDailymotionEmbedUrl(trimmed)
  );
}

/** True when the URL should play in an HTML5 video element (Cloudinary upload or direct file). */
export function isDirectPlayableVideoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || getVideoEmbedUrl(trimmed)) return false;
  if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/video/')) return true;
  if (/\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(trimmed)) return true;
  return false;
}

export function productVideoThumbnailUrl(url: string): string {
  const trimmed = normalizeProductVideoLink(url);
  if (!trimmed) return '';
  const yt = getYouTubeVideoId(trimmed);
  if (yt) return youTubeThumbnailUrl(yt);
  const vimeo = getVimeoVideoId(trimmed);
  if (vimeo) return `https://vumbnail.com/${vimeo}.jpg`;
  return '';
}
