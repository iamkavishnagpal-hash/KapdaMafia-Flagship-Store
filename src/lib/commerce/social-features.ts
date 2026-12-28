import { backendOrigin, privateFetch } from './private-fetch';
import { parseSocialFeatures } from './social-projection';
export type { SocialFeature } from './social-projection';

export async function readSocialFeatures(world: 'clothing' | 'shoes') {
  const base = backendOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL), key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return [];
  try {
    const response = await privateFetch(base.replace(/\/$/, '') + '/rest/v1/rpc/commerce_social_features_v1', {
      method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_world: world }), cache: 'no-store', signal: AbortSignal.timeout(8000)
    });
    return response.ok ? parseSocialFeatures(await response.json()) : [];
  } catch { return []; }
}
