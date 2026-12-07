export function jsonResponse(data: unknown, options: { status?: number; maxAge?: number; stale?: number } = {}): Response {
  const { status = 200, maxAge = 60, stale = 600 } = options;
  return Response.json(data, {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": status === 200 ? `public, max-age=0, s-maxage=${maxAge}, stale-while-revalidate=${stale}` : "no-store",
    },
  });
}

export function preflight(): Response {
  return new Response(null, {
    status: 204,
    headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS", "Access-Control-Max-Age": "86400" },
  });
}
