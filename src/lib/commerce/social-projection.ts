const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export type SocialFeature = { id: string; reelUrl: string; caption: string; imageUrl: string; imageAlt: string; productSlug: string };

export function parseSocialFeatures(value: unknown): SocialFeature[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 6).flatMap((v: unknown) => {
    if (!record(v) || typeof v.id !== 'string' || typeof v.reelUrl !== 'string' ||
      !/^https:\/\/(www\.)?instagram\.com\/reel\/[A-Za-z0-9_-]+\/?$/.test(v.reelUrl) ||
      typeof v.caption !== 'string' || !v.caption.trim() || v.caption.length > 100 ||
      typeof v.imageUrl !== 'string' || typeof v.imageAlt !== 'string' || !v.imageAlt.trim() ||
      typeof v.productSlug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.productSlug)) return [];
    try { if (new URL(v.imageUrl).protocol !== 'https:') return []; } catch { return []; }
    return [v as SocialFeature];
  });
}

