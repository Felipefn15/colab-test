import { NextResponse } from 'next/server';

type NominatimResult = {
  display_name: string;
  lat: string;
  lon: string;
};

function getBaseUrl() {
  // Nominatim usage policy pede identificação via User-Agent.
  // Em runtime server (Node) conseguimos setar headers; no browser não.
  // Fonte: https://nominatim.org/release-docs/latest/api/Search/
  return 'https://nominatim.openstreetmap.org';
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();
  const limit = Math.min(Number(searchParams.get('limit') ?? 6) || 6, 10);

  if (q.length < 3) {
    return NextResponse.json({ items: [] });
  }

  const url = new URL('/search', getBaseUrl());
  url.searchParams.set('q', q);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('countrycodes', 'br');

  try {
    const res = await fetch(url.toString(), {
      headers: {
        // Identificação mínima do app.
        'User-Agent': 'colab-zeladoria-poc/1.0 (Next.js route handler)',
        Accept: 'application/json',
      },
      // Cache curto reduz chamadas (respeita limites do Nominatim) e melhora UX.
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      return NextResponse.json({ items: [] }, { status: 200 });
    }

    const data = (await res.json()) as NominatimResult[];
    const items = data.map((r) => ({
      label: r.display_name,
      lat: Number(r.lat),
      lng: Number(r.lon),
    }));

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}

