import { NextResponse } from 'next/server';
import { getMarket } from '@/lib/server-data';

export const dynamic = 'force-dynamic';

export async function GET() {
  const payload = await getMarket();
  return NextResponse.json(payload, { headers: { 'cache-control': 'no-store' } });
}
