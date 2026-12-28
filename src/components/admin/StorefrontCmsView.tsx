'use client';

import { useEffect, useState } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import type { BusinessProfileSettings, StorefrontCmsSettings } from '@/lib/os-db/types';
import type { SiteStudioState } from '@/lib/os-db/site-studio';

export default function StorefrontCmsView({
  cms,
  profile,
  onRefresh,
  canDraft,
  canPublish,
  canManageBusiness,
}: {
  cms: StorefrontCmsSettings;
  profile: BusinessProfileSettings;
  onRefresh: () => Promise<void>;
  canDraft: boolean;
  canPublish: boolean;
  canManageBusiness: boolean;
}) {
  const [cmsForm, setCmsForm] = useState<StorefrontCmsSettings>(cms);
  const [profForm, setProfForm] = useState<BusinessProfileSettings>(profile);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [site, setSite] = useState<SiteStudioState | null>(null);
  const [previewWidth, setPreviewWidth] = useState<'desktop' | 'mobile'>('desktop');

  useEffect(() => {
    fetch('/api/admin/site', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Site Studio unavailable.')))
      .then((payload: { site: SiteStudioState }) => { setSite(payload.site); setCmsForm(payload.site.draft); })
      .catch((error: Error) => setSavedMsg(error.message));
  }, []);

  async function siteAction(action: 'draft' | 'publish' | 'rollback', revisionId?: string) {
    if (!site) return;
    setSaving(true);
    setSavedMsg('');
    try {
      const response = await fetch('/api/admin/site', {
        method: action === 'draft' ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'draft'
          ? { version: site.version, draft: cmsForm }
          : { action, version: site.version, revisionId }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Site update failed.');
      setSite(payload.site);
      setCmsForm(payload.site.draft);
      if (action !== 'draft') await onRefresh();
      setSavedMsg(action === 'draft' ? 'Draft saved. The public website has not changed.' : action === 'publish' ? 'Revision published to the storefront.' : 'Previous revision restored.');
    } catch (error) { setSavedMsg(error instanceof Error ? error.message : 'Site update failed.'); }
    finally { setSaving(false); }
  }

  async function saveBusinessProfile() {
    setSaving(true);
    setSavedMsg('');
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessProfile: profForm }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Business settings update failed.');
      await onRefresh();
      setSavedMsg('Business profile saved. Confirm legal and GST details before invoicing.');
    } catch (error) { setSavedMsg(error instanceof Error ? error.message : 'Business settings update failed.'); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">BELLA Website Studio</h2>
          <p className="text-xs text-[#a1a1aa]">
            Edit storefront copy as a draft. The owner reviews and publishes each revision.
          </p>
        </div>
        <a
          href="/store/clothing"
          target="_blank"
          rel="noreferrer"
          className="px-3.5 py-2 text-xs border border-[#27272a] text-white hover:border-white flex items-center gap-1.5"
        >
          Open Published Store <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {savedMsg && (
        <div className="text-xs bg-emerald-950/50 border border-emerald-800 text-emerald-300 px-3.5 py-2">
          {savedMsg}
        </div>
      )}

      {/* Storefront CMS */}
      <fieldset disabled={!canDraft || saving || !site} className="bg-[#111114] border border-[#232329] p-5 space-y-4 text-xs disabled:opacity-70">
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
      </fieldset>

      <section className="bg-[#111114] border border-[#232329] p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-white">Draft copy preview</h3>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPreviewWidth('desktop')} aria-pressed={previewWidth === 'desktop'} className="border border-[#3f3f46] px-2 py-1">Desktop</button>
            <button type="button" onClick={() => setPreviewWidth('mobile')} aria-pressed={previewWidth === 'mobile'} className="border border-[#3f3f46] px-2 py-1">Mobile</button>
          </div>
        </div>
        <div className={`${previewWidth === 'mobile' ? 'max-w-[390px]' : 'w-full'} mx-auto border border-[#3f3f46] bg-[#09090b] p-6 space-y-5`}>
          <div className="border-b border-[#3f3f46] pb-3 text-[10px] tracking-widest text-[#a1a1aa]">{cmsForm.clothing_ticker}</div>
          <p className="text-[#dc2626] uppercase tracking-widest">{cmsForm.clothing_eyebrow}</p>
          <h4 className="text-3xl font-black text-white">{cmsForm.clothing_headline}</h4>
          <p className="inline-block border border-white px-3 py-2 text-white">{cmsForm.clothing_cta}</p>
          <div className="border-t border-[#3f3f46] pt-4 text-[#a1a1aa]">{cmsForm.shipping_note}</div>
        </div>
        <p className="text-[#a1a1aa]">Copy preview only. Open the published store for the full layout.</p>
      </section>

      <div className="flex flex-wrap gap-3">
        {canDraft && <button type="button" disabled={saving || !site} onClick={() => siteAction('draft')} className="bg-[#dc2626] text-white text-xs font-bold px-5 py-3 disabled:opacity-50">Save Draft</button>}
        {canPublish && <button type="button" disabled={saving || !site} onClick={() => siteAction('publish')} className="border border-white text-white text-xs font-bold px-5 py-3 disabled:opacity-50">Publish Saved Draft</button>}
      </div>
      {canPublish && site && site.history.length > 0 && <section className="border border-[#232329] p-5 text-xs space-y-3">
        <h3 className="font-bold text-white">Published revisions</h3>
        {[...site.history].reverse().map((revision) => <div key={revision.id} className="flex justify-between gap-3 border-t border-[#232329] pt-2 text-[#a1a1aa]">
          <span>{new Date(revision.publishedAt).toLocaleString('en-IN')} · {revision.content.clothing_headline}</span>
          <button type="button" disabled={saving} onClick={() => siteAction('rollback', revision.id)} className="text-white underline">Restore</button>
        </div>)}
      </section>}

      {/* GST Business Profile */}
      {canManageBusiness && <section className="bg-[#111114] border border-[#232329] p-5 space-y-4 text-xs">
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
      </section>}

      {canManageBusiness && <button type="button" onClick={saveBusinessProfile} disabled={saving} className="border border-[#3f3f46] text-white text-xs font-bold px-6 py-3 flex items-center gap-2 disabled:opacity-50">
        <Check className="h-4 w-4" /> Save Business Profile
      </button>}
    </div>
  );
}
