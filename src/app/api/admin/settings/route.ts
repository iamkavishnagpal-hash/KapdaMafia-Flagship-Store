import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import { saveBusinessProfile, saveShippingZoneSettings, saveStorefrontCms } from '@/lib/os-db/repository';
import { getClientIp } from '@/lib/os-db/security';

export async function POST(req: Request) {
  const auth = await requireAdmin(['owner'], req);
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (body?.businessProfile) {
      const businessProfile = await saveBusinessProfile(body.businessProfile);
      await logAudit({
        actor_email: auth.session.email,
        actor_role: auth.session.role,
        action: 'settings.business_profile',
        resource: 'os_settings',
        resource_id: 'business_profile',
        ip_address: getClientIp(req),
      });
      return NextResponse.json({ businessProfile });
    }
    if (body?.storefrontCms) {
      const storefrontCms = await saveStorefrontCms(body.storefrontCms);
      await logAudit({
        actor_email: auth.session.email,
        actor_role: auth.session.role,
        action: 'settings.storefront_cms',
        resource: 'os_settings',
        resource_id: 'storefront_cms',
        ip_address: getClientIp(req),
      });
      return NextResponse.json({ storefrontCms });
    }
    if (body?.shippingZones) {
      const shippingZones = await saveShippingZoneSettings(body.shippingZones);
      await logAudit({
        actor_email: auth.session.email,
        actor_role: auth.session.role,
        action: 'settings.shipping_zones',
        resource: 'os_settings',
        resource_id: 'shipping_zones',
        ip_address: getClientIp(req),
      });
      return NextResponse.json({ shippingZones });
    }
    return NextResponse.json({ error: 'No settings payload provided.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save settings' },
      { status: 500 }
    );
  }
}
