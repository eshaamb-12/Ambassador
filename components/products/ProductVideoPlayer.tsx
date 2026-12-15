'use client';

import {
  getVideoEmbedUrl,
  isDirectPlayableVideoUrl,
  normalizeProductVideoLink,
} from '@/lib/galleryVideo.util';
import { normalizeCloudinaryVideoUrl } from '@/utils/productMedia.util';

type Props = {
  src: string;
  className?: string;
  videoClassName?: string;
};

/** Plays uploaded/direct video files or embeds social links (YouTube, Vimeo, etc.). */
export default function ProductVideoPlayer({ src, className = '', videoClassName = '' }: Props) {
  const url = normalizeProductVideoLink(src);
  const embed = url ? getVideoEmbedUrl(url) : null;
  const direct = url ? isDirectPlayableVideoUrl(url) : false;
  const videoSrc = direct ? normalizeCloudinaryVideoUrl(url) : '';

  if (!url) return null;

  if (embed) {
    return (
      <iframe
        src={embed}
        title="Product video"
        className={className || 'h-full w-full border-0 bg-black'}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    );
  }

  if (direct && videoSrc) {
    return (
      <video
        key={videoSrc}
        src={videoSrc}
        controls
        playsInline
        className={videoClassName || 'h-full w-full bg-black object-contain'}
      >
        Your browser does not support the video tag.
      </video>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 bg-[#EEF5F9] p-6 text-center ${className}`}
    >
      <p className="text-sm text-gray-600">This video opens on the original platform.</p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center rounded-lg bg-[#0F4C69] px-4 py-2 text-sm font-medium text-white hover:bg-[#0d3f59]"
      >
        Watch video
      </a>
    </div>
  );
}