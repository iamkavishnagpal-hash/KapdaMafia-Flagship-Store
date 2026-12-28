import { NextResponse } from 'next/server';
import { validateDiscountCode } from '@/lib/os-db/repository';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { code?: string; subtotal?: number };
    const result = await validateDiscountCode(body.code || '', Number(body.subtotal || 0));
    if (!result.valid) {
      return NextResponse.json({ valid: false, error: result.reason }, { status: 400 });
    }
    return NextResponse.json({
      valid: true,
      code: result.discount?.code,
      discountAmount: result.discountAmount,
      title: result.discount?.title,
    });
  } catch {
    return NextResponse.json({ valid: false, error: 'Could not validate code' }, { status: 400 });
  }
}
