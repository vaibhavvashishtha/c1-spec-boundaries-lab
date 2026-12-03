// Small HTTP client for the Session 4 scripts: one request, with an optional timeout like a partner's client.
export interface Reply {
  status: number;
  headers: Headers;
  body: Record<string, unknown>;
}

export async function call(
  url: string,
  method: string,
  headers: Record<string, string> = {},
  body?: unknown,
  timeoutMs?: number,
): Promise<Reply | 'timeout'> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try { parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {}; } catch { parsed = { raw: text }; }
    return { status: res.status, headers: res.headers, body: parsed };
  } catch (err) {
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) return 'timeout';
    throw err;
  }
}

// Does the server have this route? A known path answers 405 to the wrong method; an unknown one answers 404.
export async function hasRoute(url: string): Promise<boolean> {
  const reply = await call(url, 'GET');
  return reply !== 'timeout' && reply.status !== 404;
}
