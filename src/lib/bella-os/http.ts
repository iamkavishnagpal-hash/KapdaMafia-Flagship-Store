import { NextResponse } from 'next/server';
import { AuthorizationError } from './rbac';
import { BusinessError } from './engine';

export function handleBellaApiError(err: unknown) {
  if (err instanceof AuthorizationError) {
    return NextResponse.json({ error: err.message, code: 'FORBIDDEN' }, { status: err.status });
  }
  if (err instanceof BusinessError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  console.error('[BELLA OS API ERROR]', err);
  return NextResponse.json(
    { error: 'Internal server error', code: 'INTERNAL_ERROR' },
    { status: 500 }
  );
}
