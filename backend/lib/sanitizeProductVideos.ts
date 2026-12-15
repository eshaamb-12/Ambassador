import {
  isValidProductVideoLink,
  normalizeProductVideoLink,
} from '@/lib/galleryVideo.util';

const MAX_PRODUCT_VIDEOS = 2;

/** Normalize admin product videos: uploaded Cloudinary rows and any https video page link. */
export function sanitizeProductVideosPayload(
  videos: unknown,
  videoPublicIds: unknown,
): { videos: string[]; videoPublicIds: string[] } {
  const rawVideos = Array.isArray(videos) ? videos : [];
  const rawPublicIds = Array.isArray(videoPublicIds) ? videoPublicIds : [];
  const slotCount = Math.min(
    MAX_PRODUCT_VIDEOS,
    Math.max(rawVideos.length, rawPublicIds.length),
  );

  const outVideos: string[] = [];
  const outPublicIds: string[] = [];

  for (let i = 0; i < slotCount; i++) {
    const pid = String(rawPublicIds[i] ?? '').trim();
    const normalizedLink = normalizeProductVideoLink(String(rawVideos[i] ?? ''));

    if (normalizedLink && isValidProductVideoLink(normalizedLink)) {
      outVideos.push(normalizedLink);
      outPublicIds.push(pid);
      continue;
    }

    const rawUrl = typeof rawVideos[i] === 'string' ? rawVideos[i].trim() : '';
    if (pid && rawUrl) {
      outVideos.push(rawUrl);
      outPublicIds.push(pid);
      continue;
    }

    if (pid) {
      outVideos.push('');
      outPublicIds.push(pid);
    }
  }

  return { videos: outVideos, videoPublicIds: outPublicIds };
}