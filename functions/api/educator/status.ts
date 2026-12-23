interface PagesContext {
  request: Request;
  env: { GEMINI_API_KEY?: string };
}

export async function onRequestGet(ctx: PagesContext): Promise<Response> {
  return Response.json(
    { configured: Boolean(ctx.env.GEMINI_API_KEY) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
