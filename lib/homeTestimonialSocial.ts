export const HOME_TESTIMONIAL_SOCIAL_PLATFORMS = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'x', label: 'X (Twitter)' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'threads', label: 'Threads' },
  { id: 'pinterest', label: 'Pinterest' },
  { id: 'website', label: 'Website' },
  { id: 'other', label: 'Other' },
] as const;

export type HomeTestimonialSocialPlatform =
  (typeof HOME_TESTIMONIAL_SOCIAL_PLATFORMS)[number]['id'];

export interface HomeTestimonialSocialLink {
  platform: HomeTestimonialSocialPlatform;
  url: string;
  /** Optional label when platform is “other”. */
  label?: string;
}

const PLATFORM_IDS = new Set<string>(HOME_TESTIMONIAL_SOCIAL_PLATFORMS.map((p) => p.id));
const MAX_SOCIAL_LINKS = 8;

export function socialPlatformLabel(platform: HomeTestimonialSocialPlatform): string {
  return HOME_TESTIMONIAL_SOCIAL_PLATFORMS.find((p) => p.id === platform)?.label ?? 'Link';
}

function normalizeSocialUrl(raw: string): string {
  let trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) trimmed = `https:${trimmed}`;
  if (!/^https?:\/\//i.test(trimmed)) trimmed = `https://${trimmed}`;
  return trimmed;
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizePlatform(raw: unknown): HomeTestimonialSocialPlatform {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (s === 'twitter') return 'x';
  return PLATFORM_IDS.has(s) ? (s as HomeTestimonialSocialPlatform) : 'other';
}

/** Guess platform from a pasted profile URL (admin convenience). */
export function inferHomeTestimonialSocialPlatform(url: string): HomeTestimonialSocialPlatform {
  const normalized = normalizeSocialUrl(url);
  if (!normalized) return 'other';
  let host = '';
  try {
    host = new URL(normalized).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return 'other';
  }

  if (host.includes('instagram.com')) return 'instagram';
  if (host.includes('facebook.com') || host === 'fb.com' || host.endsWith('.fb.com')) return 'facebook';
  if (host.includes('linkedin.com')) return 'linkedin';
  if (host.includes('youtube.com') || host === 'youtu.be') return 'youtube';
  if (host.includes('tiktok.com')) return 'tiktok';
  if (host.includes('threads.net')) return 'threads';
  if (host.includes('pinterest.com') || host.endsWith('.pin.it')) return 'pinterest';
  if (host.includes('twitter.com') || host === 'x.com') return 'x';
  if (host.includes('wa.me') || host.includes('whatsapp.com')) return 'whatsapp';
  return 'website';
}

/** Admin payload → stored social links. */
export function sanitizeHomeTestimonialSocialLinks(raw: unknown): HomeTestimonialSocialLink[] {
  if (!Array.isArray(raw)) return [];
  const out: HomeTestimonialSocialLink[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as HomeTestimonialSocialLink;
    const url = normalizeSocialUrl(String(row.url ?? ''));
    if (!url || !isValidHttpUrl(url)) continue;
    const platform = normalizePlatform(row.platform);
    const label =
      typeof row.label === 'string' ? row.label.trim().slice(0, 40) : '';
    out.push({
      platform,
      url,
      ...(label ? { label } : {}),
    });
    if (out.length >= MAX_SOCIAL_LINKS) break;
  }

  return out;
}