export interface Env {
  DB: D1Database;
  APP_ENV: string;
  ALLOWED_ORIGINS: string;
}

const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      ...(origin ? {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,authorization",
        "vary": "Origin"
      } : {})
    }
  });

function allowedOrigin(request: Request, env: Env): string {
  const origin = request.headers.get("Origin") || "";
  const allow = (env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean);
  return allow.includes(origin) ? origin : "";
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = allowedOrigin(request, env);
    const requestOrigin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      if (requestOrigin && !origin) return json({ error: "Origin not allowed" }, 403);
      return new Response(null, { status: 204, headers: origin ? {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,authorization",
        "access-control-max-age": "86400",
        "vary": "Origin"
      } : {} });
    }
    if (requestOrigin && !origin) return json({ error: "Origin not allowed" }, 403);

    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      try {
        const result = await env.DB.prepare("SELECT 1 AS ok").first<{ok:number}>();
        if (result?.ok !== 1) throw new Error("D1 health query failed");
        return json({ service: "DANEGRAM API", status: "ok", environment: env.APP_ENV, database: "connected" }, 200, origin);
      } catch {
        return json({ service: "DANEGRAM API", status: "degraded", database: "unavailable" }, 503, origin);
      }
    }
    if (url.pathname === "/") {
      return json({ name: "DANEGRAM API", version: "0.1.0", environment: env.APP_ENV, health: "/health" }, 200, origin);
    }
    return json({ error: "Not found" }, 404, origin);
  }
};
