'use client';

import { useState } from 'react';
import { Bot, Send } from 'lucide-react';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

const PROMPTS = [
  'Aaj total kitni sale hui?',
  'Kapda Mafia aur Shoes Mafia ki sales compare karo',
  'Is mahine ka profit aur net GST kitna hua?',
  'Kaunse T-shirts low stock mein hain?',
  'Purchase draft prepare karo for low-stock products',
  'Kitne website orders dispatch hone baaki hain?',
];

export default function AssistantView() {
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'Ask me anything about Kapda Mafia OS — live sales by channel, low-stock SKUs, GST payable, net profit, Khata dues, or pending dispatches.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.answer || data.error || 'Unable to answer.' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Bot className="h-5 w-5 text-[#dc2626]" /> AI Business Assistant
        </h2>
        <p className="text-xs text-[#a1a1aa]">
          Queries live Supabase PostgreSQL inventory, omnichannel orders, GST & Khata data under your RBAC session.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => ask(p)}
            className="px-3 py-1.5 text-[11px] bg-[#111114] border border-[#27272a] hover:border-white text-[#e4e4e7] cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="bg-[#111114] border border-[#232329] p-4 space-y-3 h-[420px] overflow-y-auto">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`p-3 text-xs whitespace-pre-line max-w-[85%] ${
              m.role === 'user'
                ? 'ml-auto bg-[#dc2626] text-white'
                : 'bg-[#09090b] border border-[#232329] text-[#e4e4e7]'
            }`}
          >
            {m.text}
          </div>
        ))}
        {loading && <p className="text-xs text-[#71717a]">Querying live business metrics…</p>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about sales, stock, GST, orders, or profit…"
          className="flex-1 bg-[#111114] border border-[#27272a] px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#dc2626]"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" /> Ask
        </button>
      </form>
    </div>
  );
}
