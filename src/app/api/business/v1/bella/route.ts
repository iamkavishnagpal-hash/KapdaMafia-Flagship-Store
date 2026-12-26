import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/bella-os/auth';
import { decideBellaProposal, listBellaProposals, runBellaChief } from '@/lib/bella-os/bella-chief';
import { hasPermission } from '@/lib/bella-os/rbac';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    const session = await requireSession();
    const proposals = await listBellaProposals(session);
    return NextResponse.json({
      boss: 'BELLA',
      role: session.role,
      businessName: session.activeBusinessName,
      proposals,
    });
  } catch (err) {
    return handleBellaApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = (await req.json().catch(() => null)) as {
      prompt?: string;
      action?: 'DECIDE';
      proposalId?: string;
      decision?: 'APPROVED' | 'REJECTED';
    } | null;

    if (body?.action === 'DECIDE') {
      if (!hasPermission(session.role, 'inventory:adjust')) {
        return NextResponse.json({ error: 'Only Owner/Manager/Stock may approve proposals' }, { status: 403 });
      }
      if (!body.proposalId || (body.decision !== 'APPROVED' && body.decision !== 'REJECTED')) {
        return NextResponse.json({ error: 'proposalId and decision required' }, { status: 400 });
      }
      const res = await decideBellaProposal(session, body.proposalId, body.decision);
      return NextResponse.json(res);
    }

    const prompt = body?.prompt?.trim() ?? '';
    if (!prompt) {
      return NextResponse.json({ error: 'prompt is required' }, { status: 400 });
    }
    const response = await runBellaChief(session, prompt);
    return NextResponse.json(response);
  } catch (err) {
    return handleBellaApiError(err);
  }
}
