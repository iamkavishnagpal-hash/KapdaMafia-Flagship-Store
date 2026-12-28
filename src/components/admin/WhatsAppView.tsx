'use client';

import { useEffect, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import type { OsProduct, OsWhatsAppMessage } from '@/lib/os-db/types';

export default function WhatsAppView({ products }: { products: OsProduct[] }) {
  const [messages, setMessages] = useState<OsWhatsAppMessage[]>([]);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  async function loadMessages() {
    const res = await fetch('/api/admin/whatsapp', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages || []);
    }
  }

  useEffect(() => {
    loadMessages();
  }, []);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim() || !text.trim()) return;
    setSending(true);
    setStatusMsg('');
    const res = await fetch('/api/admin/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_phone: phone, customer_name: name, message_text: text }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(`Message saved (${data.deliveryStatus}).`);
      setText('');
      await loadMessages();
    }
    setSending(false);
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">WhatsApp Commerce Hub</h2>
        <p className="text-xs text-[#a1a1aa]">
          Customer product discovery, live order tracking replies & WhatsApp Cloud API webhook (<code className="text-white">/api/webhooks/whatsapp</code>).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-5 items-start">
        <form onSubmit={handleSend} className="bg-[#111114] border border-[#232329] p-4 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-400" /> Send Product / Order Assist
          </h3>
          <input
            required
            placeholder="Customer WhatsApp Number (10-digit or +91…)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
          />
          <input
            placeholder="Customer Name (optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
          />
          <div>
            <label className="block text-[#a1a1aa] mb-1">Insert Product Link</label>
            <select
              onChange={(e) => {
                const p = products.find((x) => x.id === e.target.value);
                if (p) {
                  setText(
                    `Hi! Check out *${p.name}* at Kapda Mafia for ₹${p.price} (MRP ₹${p.mrp}): https://kapdamafia.vercel.app/products/${p.id}`
                  );
                }
              }}
              className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
              defaultValue=""
            >
              <option value="" disabled>
                Choose a product to insert…
              </option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — ₹{p.price}
                </option>
              ))}
            </select>
          </div>
          <textarea
            required
            rows={4}
            placeholder="Type message…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
          />
          {statusMsg && <p className="text-emerald-400">{statusMsg}</p>}
          <button
            type="submit"
            disabled={sending}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" /> {sending ? 'Sending…' : 'Send / Log WhatsApp Message'}
          </button>
        </form>

        <div className="bg-[#111114] border border-[#232329] p-4 space-y-3">
          <h3 className="text-sm font-bold text-white border-b border-[#232329] pb-2">
            Recent WhatsApp Enquiries & Replies ({messages.length})
          </h3>
          <div className="space-y-2.5 max-h-96 overflow-y-auto text-xs">
            {messages.length === 0 ? (
              <p className="text-[#71717a] py-8 text-center">
                No WhatsApp messages logged yet. Inbound webhook messages and outbound replies appear here.
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="bg-[#09090b] border border-[#1e1e24] p-3 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">
                      {m.customer_name || m.customer_phone} ({m.direction.toUpperCase()})
                    </span>
                    <span className="text-[10px] text-[#71717a]">
                      {new Date(m.created_at).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[#d4d4d8]">{m.message_text}</p>
                  {m.reply_text && (
                    <p className="text-emerald-400 text-[11px] border-t border-[#1e1e24] pt-1 mt-1">
                      Auto-Reply: {m.reply_text}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
