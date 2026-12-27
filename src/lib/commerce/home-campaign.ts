import { backendOrigin, privateFetch } from './private-fetch';
export type HomeCampaign = {
  headline: string; description: string; imageUrl: string; imageAlt: string; productSlug: string;
};

export function parseHomeCampaign(value: unknown): HomeCampaign | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<HomeCampaign>;
  if (typeof v.headline !== 'string' || !v.headline.trim() || v.headline.length > 60 ||
      typeof v.description !== 'string' || !v.description.trim() || v.description.length > 180 ||
      typeof v.imageUrl !== 'string' || typeof v.imageAlt !== 'string' || !v.imageAlt.trim() ||
      typeof v.productSlug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.productSlug)) return null;
  try { if (new URL(v.imageUrl).protocol !== 'https:') return null; } catch { return null; }
  return v as HomeCampaign;
}

export async function readHomeCampaign(world: 'clothing' | 'shoes' = 'clothing'): Promise<HomeCampaign | null> {
  const base = backendOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return null;
  try {
    const response = await privateFetch(base.replace(/\/$/, '') + '/rest/v1/rpc/commerce_home_campaign_world_v1', {
      method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_world: world }), cache: 'no-store', signal: AbortSignal.timeout(8000)
    });
    return response.ok ? parseHomeCampaign(await response.json()) : null;
  } catch { return null; }
}
