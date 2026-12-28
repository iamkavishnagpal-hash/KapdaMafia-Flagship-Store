import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import {
  listExpenses,
  listInvoices,
  listParties,
  listProducts,
  listPurchases,
} from '@/lib/os-db/repository';
import { checkRateLimit, getClientIp } from '@/lib/os-db/security';

export async function POST(req: Request) {
  const auth = await requireAdmin(['owner', 'manager', 'cashier'], req);
  if ('response' in auth) return auth.response;

  const rl = checkRateLimit(`ai:${auth.session.email}:${getClientIp(req)}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = (await req.json()) as { question?: string };
    const q = (body.question || '').trim();
    if (!q) {
      return NextResponse.json({ error: 'Please enter a question.' }, { status: 400 });
    }

    const [products, invoices, parties, purchases, expenses] = await Promise.all([
      listProducts(),
      listInvoices({ limit: 300 }),
      listParties(),
      listPurchases(),
      listExpenses(),
    ]);

    const today = new Date().toISOString().slice(0, 10);
    const validInv = invoices.filter((i) => i.doc_type === 'tax_invoice' && i.fulfillment_status !== 'cancelled');
    const todaySales = validInv.filter((i) => i.created_at.startsWith(today)).reduce((s, i) => s + i.grand_total, 0);
    const totalSales = validInv.reduce((s, i) => s + i.grand_total, 0);
    const totalTaxable = validInv.reduce((s, i) => s + i.taxable_amount, 0);
    const gstOut = validInv.reduce((s, i) => s + i.cgst_total + i.sgst_total + i.igst_total, 0);
    const gstIn = purchases.reduce((s, p) => s + (p.gst_total || 0), 0);
    const totalExp = expenses.reduce((s, e) => s + e.amount, 0);
    const cogs = validInv.reduce(
      (sum, inv) =>
        sum +
        inv.items.reduce((s, it) => {
          const prod = products.find((p) => p.id === it.product_id);
          return s + (prod?.cost_price || Math.round(it.unit_price * 0.48)) * it.qty;
        }, 0),
      0
    );
    const netProfit = totalTaxable - cogs - totalExp;

    const byChannel: Record<string, number> = { pos: 0, online: 0, amazon: 0, flipkart: 0, meesho: 0, whatsapp: 0 };
    for (const inv of validInv) {
      byChannel[inv.source] = (byChannel[inv.source] || 0) + inv.grand_total;
    }

    const lowStock = products.flatMap((p) =>
      Object.entries(p.stock || {})
        .filter(([, count]) => count <= p.low_stock_threshold)
        .map(([size, count]) => `${p.name} (${size}: ${count} left)`)
    );

    const pendingOrders = invoices.filter(
      (i) => i.source !== 'pos' && ['pending', 'confirmed', 'packed'].includes(i.fulfillment_status)
    );
    const toCollect = parties.reduce((s, p) => (p.balance > 0 ? s + p.balance : s), 0);
    const toPay = parties.reduce((s, p) => (p.balance < 0 ? s + Math.abs(p.balance) : s), 0);

    const ql = q.toLowerCase();
    let answer = '';

    if (ql.includes('stock') || ql.includes('inventory') || ql.includes('low')) {
      answer =
        `Live Inventory Summary (${products.length} SKUs):\n` +
        `• Low/Out-of-Stock Alerts (${lowStock.length}): ${lowStock.slice(0, 10).join(', ') || 'None — all sizes healthy!'}\n` +
        `• Retail Stock Valuation: ₹${products
          .reduce((s, p) => s + Object.values(p.stock || {}).reduce((a, b) => a + b, 0) * p.price, 0)
          .toLocaleString('en-IN')}`;
    } else if (ql.includes('gst') || ql.includes('profit') || ql.includes('tax') || ql.includes('p&l')) {
      answer =
        `Financial & GST Snapshot:\n` +
        `• Gross Sales: ₹${totalSales.toLocaleString('en-IN')} (Taxable: ₹${totalTaxable.toFixed(0)})\n` +
        `• Output GST: ₹${gstOut.toFixed(2)} | Input ITC: ₹${gstIn.toFixed(2)} | Net GST Payable: ₹${Math.max(0, gstOut - gstIn).toFixed(2)}\n` +
        `• Estimated COGS: ₹${cogs.toFixed(0)} | Shop Expenses: ₹${totalExp.toLocaleString('en-IN')}\n` +
        `• Estimated Net Profit: ₹${netProfit.toFixed(2)}`;
    } else if (ql.includes('order') || ql.includes('pending') || ql.includes('ship') || ql.includes('dispatch')) {
      answer =
        `Fulfillment & Order Queue:\n` +
        `• Pending Dispatch Orders: ${pendingOrders.length}\n` +
        (pendingOrders.length > 0
          ? pendingOrders
              .slice(0, 6)
              .map((o) => `• ${o.invoice_no} (${o.source.toUpperCase()}) — ${o.customer_name} — ₹${o.grand_total} [${o.fulfillment_status}]`)
              .join('\n')
          : '• All online & marketplace orders are currently dispatched or delivered.');
    } else if (ql.includes('khata') || ql.includes('collect') || ql.includes('party') || ql.includes('pay')) {
      answer =
        `Parties & Khata Ledger:\n` +
        `• To Collect (Receivable): ₹${toCollect.toLocaleString('en-IN')}\n` +
        `• To Pay (Payable): ₹${toPay.toLocaleString('en-IN')}\n` +
        `• Total Registered Parties: ${parties.length}`;
    } else {
      answer =
        `Kapda Mafia Live Business Snapshot:\n` +
        `• Today's Sales: ₹${todaySales.toLocaleString('en-IN')} | Total Sales: ₹${totalSales.toLocaleString('en-IN')} (${validInv.length} invoices)\n` +
        `• Channel Split: POS ₹${byChannel.pos.toLocaleString('en-IN')} · Website ₹${byChannel.online.toLocaleString('en-IN')} · Amazon ₹${byChannel.amazon.toLocaleString('en-IN')} · Flipkart ₹${byChannel.flipkart.toLocaleString('en-IN')} · Meesho ₹${byChannel.meesho.toLocaleString('en-IN')} · WhatsApp ₹${byChannel.whatsapp.toLocaleString('en-IN')}\n` +
        `• Pending Dispatch: ${pendingOrders.length} orders | Low Stock Alerts: ${lowStock.length} variants\n` +
        `• Khata To Collect: ₹${toCollect.toLocaleString('en-IN')} | Net GST Payable: ₹${Math.max(0, gstOut - gstIn).toFixed(2)}`;
    }

    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'assistant.query',
      resource: 'ai_assistant',
      details: { question: q.slice(0, 120) },
      ip_address: getClientIp(req),
    });

    return NextResponse.json({ answer });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Assistant error' },
      { status: 500 }
    );
  }
}
