'use client';

import { useState } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import type { BusinessProfileSettings, ShippingZoneSettings, StorefrontCmsSettings } from '@/lib/os-db/types';

export default function StorefrontCmsView({
  cms,
  profile,
  shippingZones,
  onRefresh,
}: {
  cms: StorefrontCmsSettings;
  profile: BusinessProfileSettings;
  shippingZones: ShippingZoneSettings;
  onRefresh: () => Promise<void>;
}) {
  const [cmsForm, setCmsForm] = useState<StorefrontCmsSettings>(cms);
  const [profForm, setProfForm] = useState<BusinessProfileSettings>(profile);
  const [shipForm, setShipForm] = useState<ShippingZoneSettings>(shippingZones);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  async function saveAll(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storefrontCms: cmsForm }),
    });
    await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ businessProfile: profForm }),
    });
    await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shippingZones: shipForm }),
    });
    await onRefresh();
    setSaving(false);
    setSavedMsg('Storefront copy & GST business profile updated live.');
  }

  return (
    <form onSubmit={saveAll} className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Storefront CMS & Business Settings</h2>
          <p className="text-xs text-[#a1a1aa]">
            Edit live hero headlines, tickers, store policies, and GST invoice details.
          </p>
        </div>
        <a
          href="/store/clothing"
          target="_blank"
          rel="noreferrer"
          className="px-3.5 py-2 text-xs border border-[#27272a] text-white hover:border-white flex items-center gap-1.5"
        >
          Preview Live Store <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {savedMsg && (
        <div className="text-xs bg-emerald-950/50 border border-emerald-800 text-emerald-300 px-3.5 py-2">
          {savedMsg}
        </div>
      )}

      {/* Storefront CMS */}
      <section className="bg-[#111114] border border-[#232329] p-5 space-y-4 text-xs">
        <h3 className="text-sm font-bold text-white border-b border-[#232329] pb-2">
          Storefront Hero & Announcements
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[#a1a1aa] mb-1">Kapda Mafia Hero Headline</label>
            <input
              value={cmsForm.clothing_headline}
              onChange={(e) => setCmsForm({ ...cmsForm, clothing_headline: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Kapda Mafia Ticker</label>
            <input
              value={cmsForm.clothing_ticker}
              onChange={(e) => setCmsForm({ ...cmsForm, clothing_ticker: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Shoes Mafia Hero Headline</label>
            <input
              value={cmsForm.shoes_headline}
              onChange={(e) => setCmsForm({ ...cmsForm, shoes_headline: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Shoes Mafia Ticker</label>
            <input
              value={cmsForm.shoes_ticker}
              onChange={(e) => setCmsForm({ ...cmsForm, shoes_ticker: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Flagship Store Address</label>
            <input
              value={cmsForm.store_address}
              onChange={(e) => setCmsForm({ ...cmsForm, store_address: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Shipping Note</label>
            <input
              value={cmsForm.shipping_note}
              onChange={(e) => setCmsForm({ ...cmsForm, shipping_note: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
        </div>
      </section>

      {/* GST Business Profile */}
      <section className="bg-[#111114] border border-[#232329] p-5 space-y-4 text-xs">
        <h3 className="text-sm font-bold text-white border-b border-[#232329] pb-2">
          Business & GST Tax Invoice Profile
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[#a1a1aa] mb-1">Trade Name (on Bills)</label>
            <input
              value={profForm.trade_name}
              onChange={(e) => setProfForm({ ...profForm, trade_name: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Legal Entity Name</label>
            <input
              value={profForm.legal_name}
              onChange={(e) => setProfForm({ ...profForm, legal_name: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">GSTIN</label>
            <input
              value={profForm.gstin}
              onChange={(e) => setProfForm({ ...profForm, gstin: e.target.value.toUpperCase() })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">UPI ID (for Bills)</label>
            <input
              value={profForm.upi_id}
              onChange={(e) => setProfForm({ ...profForm, upi_id: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Invoice Prefix</label>
            <input
              value={profForm.invoice_prefix}
              onChange={(e) => setProfForm({ ...profForm, invoice_prefix: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">State Code (e.g. 06 = Haryana)</label>
            <input
              value={profForm.state_code}
              onChange={(e) => setProfForm({ ...profForm, state_code: e.target.value })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">PAN / Financial Year</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={profForm.pan || ''}
                onChange={(e) => setProfForm({ ...profForm, pan: e.target.value.toUpperCase() })}
                placeholder="PAN"
                className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
              <input
                value={profForm.financial_year || '2026-27'}
                onChange={(e) => setProfForm({ ...profForm, financial_year: e.target.value })}
                placeholder="FY"
                className="bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Shoes Mafia Brand / Legal Separation</label>
            <select
              value={profForm.brand_separation_mode || 'shared_entity_brand_split'}
              onChange={(e) =>
                setProfForm({
                  ...profForm,
                  brand_separation_mode: e.target.value as BusinessProfileSettings['brand_separation_mode'],
                })
              }
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            >
              <option value="shared_entity_brand_split">Shared Legal Entity (Brand-level P&amp;L Split)</option>
              <option value="separate_legal_entities">Separate Legal Entity (Requires Separate GSTIN)</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-[#a1a1aa] mb-1">Invoice Terms & Conditions</label>
          <textarea
            rows={3}
            value={profForm.terms_and_conditions}
            onChange={(e) => setProfForm({ ...profForm, terms_and_conditions: e.target.value })}
            className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
          />
        </div>
      </section>

      {/* Shipping & Delivery Zones */}
      <section className="bg-[#111114] border border-[#232329] p-5 space-y-4 text-xs">
        <h3 className="text-sm font-bold text-white border-b border-[#232329] pb-2">
          Shipping & Delivery Zones (Shopify Delivery Rules)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[#a1a1aa] mb-1">Free Shipping Above (₹)</label>
            <input
              type="number"
              value={shipForm.free_shipping_threshold}
              onChange={(e) => setShipForm({ ...shipForm, free_shipping_threshold: Number(e.target.value) })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Standard Pan-India (₹)</label>
            <input
              type="number"
              value={shipForm.standard_rate}
              onChange={(e) => setShipForm({ ...shipForm, standard_rate: Number(e.target.value) })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">Local NIT-5 Express (₹)</label>
            <input
              type="number"
              value={shipForm.express_local_rate}
              onChange={(e) => setShipForm({ ...shipForm, express_local_rate: Number(e.target.value) })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-[#a1a1aa] mb-1">COD Fee (₹)</label>
            <input
              type="number"
              value={shipForm.cod_fee}
              onChange={(e) => setShipForm({ ...shipForm, cod_fee: Number(e.target.value) })}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-white cursor-pointer">
          <input
            type="checkbox"
            checked={shipForm.cod_enabled}
            onChange={(e) => setShipForm({ ...shipForm, cod_enabled: e.target.checked })}
          />
          Enable Cash on Delivery (COD) on Storefront
        </label>
      </section>

      <button
        type="submit"
        disabled={saving}
        className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold px-6 py-3 flex items-center gap-2 cursor-pointer"
      >
        <Check className="h-4 w-4" />
        {saving ? 'Saving…' : 'Save & Publish Live Changes'}
      </button>
    </form>
  );
}
