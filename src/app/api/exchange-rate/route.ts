import { NextResponse } from 'next/server';

/** Cotação do real publicada pelo Banco Central Europeu, atualizada uma vez por dia. */
export async function GET() {
  try {
    const response = await fetch('https://api.frankfurter.dev/v1/latest?base=BRL&symbols=USD,EUR', {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(String(response.status));
    const { rates, date } = await response.json();
    return NextResponse.json({ rates, date }, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } });
  } catch {
    return NextResponse.json({ error: 'Cotação indisponível' }, { status: 503 });
  }
}
