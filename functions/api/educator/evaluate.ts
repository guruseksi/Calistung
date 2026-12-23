import { evaluateEducatorText } from '../../../server/educatorCore.ts';

interface PagesContext {
  request: Request;
  env: { GEMINI_API_KEY?: string };
}

export async function onRequestPost(ctx: PagesContext): Promise<Response> {
  let body: unknown;
  try {
    body = await ctx.request.json();
  } catch {
    return Response.json(
      { error: 'Format JSON tidak valid.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const result = await evaluateEducatorText(ctx.env.GEMINI_API_KEY, body);
  return Response.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' },
  });
}
