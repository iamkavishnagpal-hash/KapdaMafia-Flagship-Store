'use client';

import { useState } from 'react';
import { Plus, ExternalLink, Edit3, Trash2, X, Check } from 'lucide-react';
import type { OsCollection, OsProduct, WorldType } from '@/lib/os-db/types';

export default function CollectionsView({
  collections,
  products,
  onRefresh,
}: {
  collections: OsCollection[];
  products: OsProduct[];
  onRefresh: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<Partial<OsCollection> | null>(null);
  const [saving, setSaving] = useState(false);

  function openNew() {
    setEditing({
      title: '',
      slug: '',
      description: '',
      world: 'clothing',
      product_ids: [],
      published: true,
      sort_order: collections.length + 1,
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing?.title) return;
    setSaving(true);
    await fetch('/api/admin/collections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editing),
    });
    await onRefresh();
    setSaving(false);
    setEditing(null);
  }

  async function remove(id: string) {
    if (!confirm('Delete this collection?')) return;
    await fetch('/api/admin/collections?id=' + encodeURIComponent(id), { method: 'DELETE' });
    await onRefresh();
  }

  function toggleProd(pid: string) {
    if (!editing) return;
    const cur = editing.product_ids || [];
    setEditing({
      ...editing,
      product_ids: cur.includes(pid) ? cur.filter((x) => x !== pid) : [...cur, pid],
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Collections (Shopify Merchandising)</h2>
          <p className="text-xs text-[#a1a1aa]">
            Organize products into curated storefront drops & collections.
          </p>
        </div>
        <button
          onClick={openNew}
          className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-4 py-2.5 flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Create Collection
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {collections.map((c) => (
          <div key={c.id} className="bg-[#111114] border border-[#232329] p-4 flex flex-col justify-between gap-3 text-xs">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">{c.title}</h3>
                  <p className="text-[11px] text-[#71717a] font-mono">/collections/{c.slug}</p>
                </div>
                <span
                  className={`px-2 py-0.5 text-[10px] uppercase font-bold border ${
                    c.published
                      ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                  }`}
                >
                  {c.published ? 'Live' : 'Draft'}
                </span>
              </div>
              <p className="text-[#a1a1aa] mt-2 line-clamp-2">{c.description}</p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#1e1e24]">
              <span className="text-[11px] text-[#71717a] uppercase">{c.world}</span>
              <div className="flex gap-1.5">
                <a
                  href={`/collections/${c.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1.5 border border-[#27272a] text-[#a1a1aa] hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  onClick={() => setEditing(c)}
                  className="p-1.5 border border-[#27272a] text-[#a1a1aa] hover:text-white cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => remove(c.id)}
                  className="p-1.5 border border-[#27272a] text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={save} className="w-full max-w-xl bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[#232329] pb-2.5">
              <h3 className="text-sm font-bold text-white">{editing.id ? 'Edit Collection' : 'New Collection'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-[#a1a1aa] hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[#a1a1aa] mb-1">Title *</label>
                <input
                  required
                  value={editing.title || ''}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[#a1a1aa] mb-1">Slug</label>
                <input
                  value={editing.slug || ''}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  placeholder="auto-from-title"
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[#a1a1aa] mb-1">World</label>
                <select
                  value={editing.world || 'clothing'}
                  onChange={(e) => setEditing({ ...editing, world: e.target.value as WorldType })}
                  className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
                >
                  <option value="clothing">Kapda Mafia</option>
                  <option value="shoes">Shoes Mafia</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.published !== false}
                    onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                  />
                  Published on Storefront
                </label>
              </div>
            </div>
            <div>
              <label className="block text-[#a1a1aa] mb-1">Description</label>
              <textarea
                rows={2}
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-[#a1a1aa] mb-1.5">Assign Products ({(editing.product_ids || []).length})</label>
              <div className="max-h-40 overflow-y-auto border border-[#232329] bg-[#09090b] p-2 space-y-1">
                {products.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-[#d4d4d8] cursor-pointer py-0.5">
                    <input
                      type="checkbox"
                      checked={(editing.product_ids || []).includes(p.id)}
                      onChange={() => toggleProd(p.id)}
                    />
                    <span>{p.name}</span>
                    <span className="text-[10px] text-[#71717a] ml-auto">₹{p.price}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold flex items-center gap-1">
                <Check className="h-3.5 w-3.5" /> Save Collection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
