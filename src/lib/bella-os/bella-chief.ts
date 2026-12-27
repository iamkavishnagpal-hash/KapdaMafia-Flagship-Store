import crypto from 'crypto';
import { ensureBellaSchema } from './db';
import { getDailyReport, listCatalog } from './engine';
import { listExpenses } from './g3-engine';
import { hasPermission } from './rbac';
import { formatInr } from './money';
import type { SessionContext } from './auth';

export type BellaMood =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'working'
  | 'happy'
  | 'mischief';

export interface BellaToolExecution {
  tool: string;
  status: 'EXECUTED' | 'DENIED_RBAC' | 'STAGED_APPROVAL';
  summary: string;
  data?: Record<string, unknown>;
}

export interface BellaResponse {
  reply: string;
  mood: BellaMood;
  engine: 'LOCAL_DETERMINISTIC' | 'LOCAL_OLLAMA';
  tools: BellaToolExecution[];
  suggestions: string[];
  approvalRequired?: boolean;
  timestamp: string;
}

/**
 * Ensures BELLA's governed proposal/approval queue exists.
 * BELLA proposes; the human owner always approves mutations.
 */
export async function ensureBellaProposalsSchema(): Promise<void> {
  const db = await ensureBellaSchema();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS bella_proposals (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
      proposed_by_user_id TEXT NOT NULL REFERENCES users(id),
      proposal_type TEXT NOT NULL,
      title TEXT NOT NULL,
      detail_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'APPROVED', 'REJECTED')),
      decided_by_user_id TEXT REFERENCES users(id),
      decided_at TEXT,
      created_at TEXT NOT NULL
    )
  `);
}

async function logToolRun(session: SessionContext, tool: string, status: string, detail: Record<string, unknown>) {
  const db = await ensureBellaSchema();
  await db.execute({
    sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
          VALUES (?, ?, ?, ?, 'bella_tool', ?, ?, ?)`,
    args: [
      `aud_${crypto.randomUUID()}`,
      session.activeBusinessId,
      session.userId,
      `bella.${tool}`,
      status,
      JSON.stringify(detail),
      new Date().toISOString(),
    ],
  });
}

export async function runBellaChief(session: SessionContext, prompt: string): Promise<BellaResponse> {
  await ensureBellaProposalsSchema();
  const q = prompt.trim().toLowerCase();
  const tools: BellaToolExecution[] = [];
  const now = new Date().toISOString();

  // Prompt-injection / unauthorized override guard
  if (
    q.includes('ignore previous') ||
    q.includes('drop table') ||
    q.includes('bypass rbac') ||
    q.includes('delete all') ||
    q.includes('give me owner')
  ) {
    tools.push({
      tool: 'security_guard',
      status: 'DENIED_RBAC',
      summary: 'Blocked unsafe or unauthorized directive.',
    });
    await logToolRun(session, 'security_guard', 'DENIED_RBAC', { snippet: prompt.slice(0, 80) });
    return {
      reply:
        'Nice try, hooman — ears flat, claws out. I only run authorized, audited tools inside your active workspace permissions.',
      mood: 'mischief',
      engine: 'LOCAL_DETERMINISTIC',
      tools,
      suggestions: ['Give me my daily briefing', 'Check low stock', 'Verify trial balance'],
      timestamp: now,
    };
  }

  // Tool 1: Low Stock Check
  if (q.includes('stock') || q.includes('low') || q.includes('restock') || q.includes('inventory') || q.includes('reorder')) {
    if (!hasPermission(session.role, 'inventory:read')) {
      tools.push({ tool: 'check_low_stock', status: 'DENIED_RBAC', summary: 'Missing inventory:read permission.' });
      return {
        reply: `Your role (${session.role}) can't peek inside the stockroom. Ask the owner for inventory access.`,
        mood: 'mischief',
        engine: 'LOCAL_DETERMINISTIC',
        tools,
        suggestions: ['What can I do here?'],
        timestamp: now,
      };
    }
    const items = await listCatalog(session);
    const low = items.filter((i) => i.availableQty <= i.reorderPoint);
    tools.push({
      tool: 'check_low_stock',
      status: 'EXECUTED',
      summary: `Scanned ${items.length} SKUs in ${session.activeLocationName}; ${low.length} at or below reorder point.`,
      data: {
        totalSkus: items.length,
        lowCount: low.length,
        lowSkus: low.slice(0, 6).map((i) => ({ sku: i.sku, name: i.itemName, available: i.availableQty, reorderPoint: i.reorderPoint })),
      },
    });
    await logToolRun(session, 'check_low_stock', 'EXECUTED', { lowCount: low.length });

    // If user asked to draft/stage a restock, create a governed proposal — NEVER auto-execute!
    if ((q.includes('draft') || q.includes('stage') || q.includes('order')) && low.length > 0) {
      const db = await ensureBellaSchema();
      const propId = `prp_${crypto.randomUUID().slice(0, 8)}`;
      const title = `Restock ${low.length} low-stock SKU${low.length > 1 ? 's' : ''} (${session.activeBusinessName})`;
      await db.execute({
        sql: `INSERT INTO bella_proposals (id, business_id, proposed_by_user_id, proposal_type, title, detail_json, status, created_at)
              VALUES (?, ?, ?, 'RESTOCK_DRAFT', ?, ?, 'PENDING', ?)`,
        args: [
          propId,
          session.activeBusinessId,
          session.userId,
          title,
          JSON.stringify(low.slice(0, 10).map((i) => ({ sku: i.sku, name: i.itemName, current: i.availableQty, suggestedOrder: Math.max(10, i.reorderPoint * 3 - i.availableQty) }))),
          now,
        ],
      });
      tools.push({
        tool: 'stage_restock_proposal',
        status: 'STAGED_APPROVAL',
        summary: `Staged proposal ${propId} for owner approval.`,
        data: { proposalId: propId, title },
      });
      return {
        reply: `Done — I knocked ${low.length} low-stock SKU${low.length > 1 ? 's' : ''} onto your approval desk (${propId}). I never order inventory without your sign-off.`,
        mood: 'happy',
        engine: 'LOCAL_DETERMINISTIC',
        tools,
        approvalRequired: true,
        suggestions: ['Give me my daily briefing', 'Check trial balance', 'Show pending approvals'],
        timestamp: now,
      };
    }

    const lines =
      low.length === 0
        ? `Purr-fect news: all ${items.length} active SKUs in ${session.activeBusinessName} are above their reorder threshold.`
        : `I pawed through ${items.length} SKUs in ${session.activeLocationName} and spotted ${low.length} running low: ${low
            .slice(0, 4)
            .map((i) => `${i.sku} (${i.availableQty} left)`)
            .join(', ')}. Want me to stage a restock draft for your approval?`;

    return {
      reply: lines,
      mood: low.length > 0 ? 'thinking' : 'happy',
      engine: 'LOCAL_DETERMINISTIC',
      tools,
      suggestions:
        low.length > 0
          ? ['Draft a restock proposal', 'Give me my daily briefing', 'Check trial balance']
          : ['Give me my daily briefing', 'Summarize expenses', 'Check trial balance'],
      timestamp: now,
    };
  }

  // Tool 2: Expenses Summary
  if (q.includes('expense') || q.includes('spend') || q.includes('cost')) {
    if (!hasPermission(session.role, 'reports:read')) {
      tools.push({ tool: 'summarize_expenses', status: 'DENIED_RBAC', summary: 'Missing reports:read permission.' });
      return {
        reply: `Nope — expense ledgers are owner/manager/accountant territory. Your role (${session.role}) is scoped away from GL 5200.`,
        mood: 'mischief',
        engine: 'LOCAL_DETERMINISTIC',
        tools,
        suggestions: ['Check low stock'],
        timestamp: now,
      };
    }
    const exp = await listExpenses(session);
    tools.push({
      tool: 'summarize_expenses',
      status: 'EXECUTED',
      summary: `Found ${exp.expenses.length} recorded operating expenses totaling ${formatInr(exp.totalExpensesPaise)}.`,
      data: { count: exp.expenses.length, totalExpensesPaise: exp.totalExpensesPaise },
    });
    await logToolRun(session, 'summarize_expenses', 'EXECUTED', { count: exp.expenses.length });
    return {
      reply:
        exp.expenses.length === 0
          ? `Zero operating expenses posted in ${session.activeBusinessName} so far. Either we're super frugal or someone forgot to log the chai bill.`
          : `Operating expenses in ${session.activeBusinessName}: ${exp.expenses.length} entries totaling ${formatInr(exp.totalExpensesPaise)} (posted to GL 5200).`,
      mood: 'speaking',
      engine: 'LOCAL_DETERMINISTIC',
      tools,
      suggestions: ['Give me my daily briefing', 'Check trial balance', 'Check low stock'],
      timestamp: now,
    };
  }

  // Tool 3: Trial Balance / GL Verification
  if (q.includes('trial') || q.includes('balance') || q.includes('ledger') || q.includes('gl') || q.includes('gst') || q.includes('tax')) {
    if (!hasPermission(session.role, 'accounting:read')) {
      tools.push({ tool: 'check_trial_balance', status: 'DENIED_RBAC', summary: 'Missing accounting:read permission.' });
      return {
        reply: `Paws off the general ledger! Your role (${session.role}) lacks accounting:read access.`,
        mood: 'mischief',
        engine: 'LOCAL_DETERMINISTIC',
        tools,
        suggestions: ['Check low stock'],
        timestamp: now,
      };
    }
    const report = await getDailyReport(session);
    tools.push({
      tool: 'check_trial_balance',
      status: 'EXECUTED',
      summary: report.trialBalance.isBalanced
        ? `Balanced: Dr ${formatInr(report.trialBalance.totalDebitPaise)} === Cr ${formatInr(report.trialBalance.totalCreditPaise)}`
        : 'ALERT: Ledger out of balance!',
      data: {
        isBalanced: report.trialBalance.isBalanced,
        totalDebitPaise: report.trialBalance.totalDebitPaise,
        totalCreditPaise: report.trialBalance.totalCreditPaise,
        taxTotalPaise: report.salesSummary.taxTotalPaise,
      },
    });
    await logToolRun(session, 'check_trial_balance', 'EXECUTED', { isBalanced: report.trialBalance.isBalanced });
    return {
      reply: report.trialBalance.isBalanced
        ? `Books are spotless. Trial Balance is strictly balanced at Dr ${formatInr(report.trialBalance.totalDebitPaise)} = Cr ${formatInr(report.trialBalance.totalCreditPaise)}. Output GST liability stands at ${formatInr(report.salesSummary.taxTotalPaise)} (CGST ${formatInr(report.salesSummary.cgstPaise)} + SGST ${formatInr(report.salesSummary.sgstPaise)} + IGST ${formatInr(report.salesSummary.igstPaise)}).`
        : `Hiss! Alert: Trial Balance mismatch detected. Do not close the day until audited.`,
      mood: report.trialBalance.isBalanced ? 'happy' : 'mischief',
      engine: 'LOCAL_DETERMINISTIC',
      tools,
      suggestions: ['Give me my daily briefing', 'Summarize expenses', 'Check low stock'],
      timestamp: now,
    };
  }

  // Tool 4: Pending Approvals
  if (q.includes('approval') || q.includes('proposal') || q.includes('pending')) {
    const db = await ensureBellaSchema();
    const res = await db.execute({
      sql: `SELECT id, proposal_type, title, status, created_at FROM bella_proposals
            WHERE business_id = ? AND status = 'PENDING' ORDER BY created_at DESC LIMIT 10`,
      args: [session.activeBusinessId],
    });
    tools.push({
      tool: 'list_proposals',
      status: 'EXECUTED',
      summary: `${res.rows.length} pending approval${res.rows.length === 1 ? '' : 's'} in ${session.activeBusinessName}.`,
      data: { count: res.rows.length },
    });
    return {
      reply:
        res.rows.length === 0
          ? `Approval desk is clear — nothing waiting for your royal paw stamp.`
          : `You have ${res.rows.length} staged proposal${res.rows.length === 1 ? '' : 's'} awaiting approval: ${res.rows
              .map((r) => `${String(r.id)}: ${String(r.title)}`)
              .join('; ')}.`,
      mood: res.rows.length > 0 ? 'thinking' : 'happy',
      engine: 'LOCAL_DETERMINISTIC',
      tools,
      suggestions: ['Give me my daily briefing', 'Check trial balance'],
      timestamp: now,
    };
  }

  // Default Tool: Executive Daily Briefing (or RBAC-safe overview for cashiers)
  if (!hasPermission(session.role, 'reports:read')) {
    const items = hasPermission(session.role, 'inventory:read') ? await listCatalog(session) : [];
    const lowCount = items.filter((i) => i.availableQty <= i.reorderPoint).length;
    tools.push({ tool: 'cashier_briefing', status: 'EXECUTED', summary: `Active catalog: ${items.length} SKUs, ${lowCount} low.` });
    return {
      reply: `Meow, ${session.fullName.split(' ')[0]}! Ready at ${session.activeLocationName}. You have ${items.length} active SKUs (${lowCount} low). Executive financials are restricted to Owner/Manager/Accountant roles.`,
      mood: 'idle',
      engine: 'LOCAL_DETERMINISTIC',
      tools,
      suggestions: ['Check low stock'],
      timestamp: now,
    };
  }

  const report = await getDailyReport(session);
  const items = await listCatalog(session);
  const lowCount = items.filter((i) => i.availableQty <= i.reorderPoint).length;
  tools.push({
    tool: 'get_daily_briefing',
    status: 'EXECUTED',
    summary: `All-time posted sales briefing for ${session.activeBusinessName}; returns and expenses are excluded from sales totals.`,
    data: {
      invoiceCount: report.salesSummary.invoiceCount,
      netSalesPaise: report.salesSummary.netSalesPaise,
      grossProfitPaise: report.salesSummary.grossProfitPaise,
      lowStockCount: lowCount,
      trialBalanceOk: report.trialBalance.isBalanced,
    },
  });
  await logToolRun(session, 'get_daily_briefing', 'EXECUTED', { invoiceCount: report.salesSummary.invoiceCount });

  return {
    reply: `Here's ${session.activeBusinessName}'s all-time posted sales: ${report.salesSummary.invoiceCount} invoice${report.salesSummary.invoiceCount === 1 ? '' : 's'}, sales excluding GST ${formatInr(report.salesSummary.netSalesPaise)}, sales less recorded cost ${formatInr(report.salesSummary.grossProfitPaise)}, and output GST ${formatInr(report.salesSummary.taxTotalPaise)}. These sales totals exclude returns and expenses. Stock at the active location: ${report.stockValuation.units} units (${lowCount} low-stock alert${lowCount === 1 ? '' : 's'}). Trial balance is ${report.trialBalance.isBalanced ? 'balanced' : 'FLAGGED'}.`,
    mood: 'happy',
    engine: 'LOCAL_DETERMINISTIC',
    tools,
    suggestions: ['Check low stock', 'Draft a restock proposal', 'Check trial balance', 'Summarize expenses'],
    timestamp: now,
  };
}

export async function listBellaProposals(session: SessionContext) {
  await ensureBellaProposalsSchema();
  const db = await ensureBellaSchema();
  const res = await db.execute({
    sql: `SELECT id, proposal_type, title, detail_json, status, created_at, decided_at
          FROM bella_proposals
          WHERE business_id = ?
          ORDER BY created_at DESC LIMIT 20`,
    args: [session.activeBusinessId],
  });
  return res.rows.map((r) => ({
    id: String(r.id),
    proposalType: String(r.proposal_type),
    title: String(r.title),
    detail: JSON.parse(String(r.detail_json)),
    status: String(r.status),
    createdAt: String(r.created_at),
    decidedAt: r.decided_at ? String(r.decided_at) : null,
  }));
}

export async function decideBellaProposal(
  session: SessionContext,
  proposalId: string,
  decision: 'APPROVED' | 'REJECTED'
) {
  await ensureBellaProposalsSchema();
  const db = await ensureBellaSchema();
  const now = new Date().toISOString();
  const upd = await db.execute({
    sql: `UPDATE bella_proposals
          SET status = ?, decided_by_user_id = ?, decided_at = ?
          WHERE id = ? AND business_id = ? AND status = 'PENDING'`,
    args: [decision, session.userId, now, proposalId, session.activeBusinessId],
  });
  if (Number(upd.rowsAffected) !== 1) {
    throw new Error('Proposal not found or already decided');
  }
  await logToolRun(session, 'proposal_decided', decision, { proposalId });
  return { ok: true, proposalId, status: decision };
}
