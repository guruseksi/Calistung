interface PagesContext {
  request: Request;
  env: { GEMINI_API_KEY?: string };
}

export async function onRequestGet(_ctx: PagesContext): Promise<Response> {
  return Response.json(
    { status: 'ok', app: 'CALISTUNG', offlineCore: true },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
