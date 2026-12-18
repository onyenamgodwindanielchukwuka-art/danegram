export interface Env {
  DB: D1Database;
  APP_ENV: string;
  ALLOWED_ORIGINS: string;
  AUTH_PEPPER: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  APP_BASE_URL?: string;
}

type UserRow = { id: string; email: string; email_verified_at: string | null; account_status: string; username?: string; display_name?: string };

const encoder = new TextEncoder();
const nowIso = () => new Date().toISOString();
const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "pragma": "no-cache",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "permissions-policy": "camera=(), microphone=(), geolocation=()",
      ...(origin ? {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,authorization",
        "access-control-max-age": "86400",
        "vary": "Origin"
      } : {})
    }
  });

function allowedOrigin(request: Request, env: Env): string {
  const origin = request.headers.get("Origin") || "";
  return (env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).includes(origin) ? origin : "";
}
function randomId(bytes = 24): string {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return [...data].map(x => x.toString(16).padStart(2, "0")).join("");
}
function randomCode(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0] % 1_000_000).padStart(6, "0");
}
async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function passwordHash(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, key, 256);
  const hex = (v: Uint8Array) => [...v].map(x => x.toString(16).padStart(2, "0")).join("");
  return "pbkdf2$310000$" + hex(salt) + "$" + hex(new Uint8Array(bits));
}
async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2" || parts[1] !== "310000") return false;
  const salt = new Uint8Array((parts[2].match(/.{2}/g) || []).map(x => parseInt(x, 16)));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, key, 256);
  const actual = [...new Uint8Array(bits)].map(x => x.toString(16).padStart(2, "0")).join("");
  if (actual.length !== parts[3].length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ parts[3].charCodeAt(i);
  return diff === 0;
}
async function otpHash(code: string, userId: string, env: Env): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(env.AUTH_PEPPER), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(userId + ":" + code));
  return [...new Uint8Array(signature)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const length = Number(request.headers.get("content-length") || "0");
  if (length > 12_000) return null;
  try {
    const value = await request.json();
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}
function normalizedEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}
function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
function validUsername(value: string): boolean {
  return /^[a-zA-Z0-9_]{3,24}$/.test(value);
}
async function rateLimit(env: Env, key: string, maxHits: number, windowSeconds: number): Promise<boolean> {
  const bucket = await sha256(key);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(`
    INSERT INTO auth_rate_limits(bucket_key, window_started_at, hits)
    VALUES(?, ?, 1)
    ON CONFLICT(bucket_key) DO UPDATE SET
      hits = CASE WHEN auth_rate_limits.window_started_at <= ? THEN 1 ELSE auth_rate_limits.hits + 1 END,
      window_started_at = CASE WHEN auth_rate_limits.window_started_at <= ? THEN excluded.window_started_at ELSE auth_rate_limits.window_started_at END
    WHERE auth_rate_limits.window_started_at <= ? OR auth_rate_limits.hits < ?
    RETURNING hits
  `).bind(bucket, now, now - windowSeconds, now - windowSeconds, now - windowSeconds, maxHits).first<{hits:number}>();
  return !!row;
}
async function sendVerificationEmail(env: Env, email: string, code: string): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return false;
  const base = env.APP_BASE_URL || "https://danegram.pages.dev";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: "Your DANEGRAM verification code",
      text: "Your DANEGRAM verification code is " + code + ". It expires in 10 minutes. If you did not request this, ignore this email.\n\n" + base,
      html: "<p>Your DANEGRAM verification code is:</p><p style=\"font-size:28px;font-weight:bold;letter-spacing:6px\">" + code + "</p><p>This code expires in 10 minutes. If you did not request this, ignore this email.</p>"
    })
  });
  return response.ok;
}
async function createChallenge(env: Env, user: UserRow): Promise<boolean> {
  const code = randomCode();
  const id = randomId(16);
  const hash = await otpHash(code, user.id, env);
  await env.DB.prepare("INSERT INTO email_verification_challenges(id,user_id,code_hash,expires_at) VALUES(?,?,?,?)")
    .bind(id, user.id, hash, new Date(Date.now() + 10 * 60_000).toISOString()).run();
  return sendVerificationEmail(env, user.email, code);
}
async function authenticate(request: Request, env: Env): Promise<UserRow | null> {
  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token || token.length > 200) return null;
  const tokenHash = await sha256(token);
  return env.DB.prepare(`
    SELECT u.id,u.email,u.email_verified_at,u.account_status,p.username,p.display_name
    FROM sessions s JOIN users u ON u.id=s.user_id
    LEFT JOIN profiles p ON p.user_id=u.id
    WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at > ? AND u.account_status='active'
  `).bind(tokenHash, nowIso()).first<UserRow>();
}
async function issueSession(env: Env, user: UserRow): Promise<string> {
  const token = randomId(32);
  await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,?)")
    .bind(randomId(16), user.id, await sha256(token), new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString()).run();
  return token;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = allowedOrigin(request, env);
    const requestOrigin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      if (requestOrigin && !origin) return json({ error: "Origin not allowed" }, 403);
      return new Response(null, { status: 204, headers: origin ? {
        "access-control-allow-origin": origin, "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,authorization", "access-control-max-age": "86400", vary: "Origin"
      } : {} });
    }
    if (requestOrigin && !origin) return json({ error: "Origin not allowed" }, 403);

    const url = new URL(request.url);
    if (url.pathname === "/" && request.method === "GET") {
      return json({ name: "DANEGRAM API", version: "0.2.0", environment: env.APP_ENV, health: "/health" }, 200, origin);
    }
    if (url.pathname === "/health" && request.method === "GET") {
      try {
        const result = await env.DB.prepare("SELECT 1 AS ok").first<{ok:number}>();
        if (result?.ok !== 1) throw new Error("D1 unavailable");
        return json({ service: "DANEGRAM API", status: "ok", environment: env.APP_ENV, database: "connected" }, 200, origin);
      } catch { return json({ service: "DANEGRAM API", status: "degraded", database: "unavailable" }, 503, origin); }
    }

    if (url.pathname === "/v1/auth/register" && request.method === "POST") {
      if (!env.AUTH_PEPPER || !env.RESEND_API_KEY || !env.EMAIL_FROM) return json({ error: "Email authentication is not configured yet." }, 503, origin);
      const body = await readJson(request);
      const email = normalizedEmail(body?.email);
      const username = typeof body?.username === "string" ? body.username.trim() : "";
      const displayName = typeof body?.displayName === "string" ? body.displayName.trim() : "";
      const password = typeof body?.password === "string" ? body.password : "";
      if (!body || !validEmail(email) || !validUsername(username) || displayName.length < 1 || displayName.length > 60 || password.length < 12 || password.length > 128) {
        return json({ error: "Enter a valid email, username (3–24 letters, numbers or underscores), display name, and password of at least 12 characters." }, 400, origin);
      }
      const storedPassword = await passwordHash(password);
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      if (!await rateLimit(env, "register-ip:" + ip, 5, 3600) || !await rateLimit(env, "register-email:" + email, 3, 3600)) {
        return json({ error: "Too many attempts. Try again later." }, 429, origin);
      }
      const existing = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first<{id:string}>();
      if (existing) return json({ message: "If this address can be registered, a verification email will be sent. Check your inbox." }, 202, origin);
      const id = randomId(16);
      try {
        await env.DB.batch([
          env.DB.prepare("INSERT INTO users(id,email,password_hash,account_status) VALUES(?,?,?,'pending')").bind(id,email,storedPassword),
          env.DB.prepare("INSERT INTO profiles(user_id,username,display_name) VALUES(?,?,?)").bind(id,username,displayName)
        ]);
      } catch {
        return json({ error: "That username may already be in use. Choose another username." }, 409, origin);
      }
      const sent = await createChallenge(env, {id,email,email_verified_at:null,account_status:"pending"});
      if (!sent) return json({ error: "Account created, but email delivery failed. Configure the email sender and request a new code." }, 503, origin);
      return json({ message: "Verification code sent. It expires in 10 minutes." }, 201, origin);
    }

    if (url.pathname === "/v1/auth/login" && request.method === "POST") {
      const body = await readJson(request);
      const email = normalizedEmail(body?.email);
      const password = typeof body?.password === "string" ? body.password : "";
      if (!validEmail(email) || !password || password.length > 128) return json({ error: "Enter your email and password." }, 400, origin);
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      if (!await rateLimit(env, "login-ip:" + ip, 12, 900) || !await rateLimit(env, "login-email:" + email, 8, 900)) return json({ error: "Too many attempts. Try again later." }, 429, origin);
      const user = await env.DB.prepare("SELECT u.id,u.email,u.email_verified_at,u.account_status,u.password_hash,p.username,p.display_name FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.email=?").bind(email).first<UserRow & {password_hash:string|null}>();
      const valid = !!user?.password_hash && await verifyPassword(password,user.password_hash);
      if (!user || !valid || user.account_status !== "active" || !user.email_verified_at) return json({ error: "Email or password is incorrect, or the email address has not been verified." }, 401, origin);
      const token = await issueSession(env,user);
      return json({ message: "Signed in successfully.", token, tokenType: "Bearer", expiresIn: 2592000,
        user: { id:user.id,email:user.email,username:user.username || null,displayName:user.display_name || null } }, 200, origin);
    }

    if (url.pathname === "/v1/auth/resend-code" && request.method === "POST") {
      if (!env.AUTH_PEPPER || !env.RESEND_API_KEY || !env.EMAIL_FROM) return json({ error: "Email authentication is not configured yet." }, 503, origin);
      const body = await readJson(request);
      const email = normalizedEmail(body?.email);
      if (!validEmail(email)) return json({ error: "Enter a valid email address." }, 400, origin);
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      if (!await rateLimit(env, "resend-ip:" + ip, 5, 900) || !await rateLimit(env, "resend-email:" + email, 3, 900)) return json({ error: "Too many attempts. Try again later." }, 429, origin);
      const user = await env.DB.prepare("SELECT id,email,email_verified_at,account_status FROM users WHERE email=?").bind(email).first<UserRow>();
      if (user && user.account_status === "pending") {
        const sent = await createChallenge(env,user);
        if (!sent) return json({ error: "Email delivery failed. Please try again later." }, 503, origin);
      }
      return json({ message: "If the account needs verification, a new code will be sent." }, 202, origin);
    }

    if (url.pathname === "/v1/auth/verify-email" && request.method === "POST") {
      if (!env.AUTH_PEPPER) return json({ error: "Authentication is not configured." }, 503, origin);
      const body = await readJson(request);
      const email = normalizedEmail(body?.email);
      const code = typeof body?.code === "string" ? body.code.trim() : "";
      if (!validEmail(email) || !/^\d{6}$/.test(code)) return json({ error: "Enter your email and six-digit verification code." }, 400, origin);
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      if (!await rateLimit(env, "verify-ip:" + ip, 15, 900) || !await rateLimit(env, "verify-email:" + email, 8, 900)) {
        return json({ error: "Too many verification attempts. Try again later." }, 429, origin);
      }
      const user = await env.DB.prepare("SELECT u.id,u.email,u.email_verified_at,u.account_status,p.username,p.display_name FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.email=?").bind(email).first<UserRow>();
      if (!user || user.account_status === "suspended" || user.account_status === "closed") return json({ error: "The code is invalid or expired." }, 400, origin);
      const challenge = await env.DB.prepare(`
        SELECT id,code_hash,expires_at,attempts FROM email_verification_challenges
        WHERE user_id=? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1
      `).bind(user.id).first<{id:string;code_hash:string;expires_at:string;attempts:number}>();
      if (!challenge || challenge.attempts >= 10 || challenge.expires_at <= nowIso()) return json({ error: "The code is invalid or expired. Request a new one." }, 400, origin);
      const submitted = await otpHash(code,user.id,env);
      if (submitted !== challenge.code_hash) {
        await env.DB.prepare("UPDATE email_verification_challenges SET attempts=attempts+1 WHERE id=?").bind(challenge.id).run();
        return json({ error: "The code is invalid or expired." }, 400, origin);
      }
      await env.DB.batch([
        env.DB.prepare("UPDATE email_verification_challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL").bind(nowIso(),challenge.id),
        env.DB.prepare("UPDATE users SET email_verified_at=COALESCE(email_verified_at,?),account_status='active',updated_at=? WHERE id=?").bind(nowIso(),nowIso(),user.id)
      ]);
      const token = await issueSession(env,user);
      return json({ message: "Email verified. You are signed in.", token, tokenType: "Bearer", expiresIn: 2592000,
        user: { id:user.id,email:user.email,username:user.username || null,displayName:user.display_name || null } }, 200, origin);
    }

    if (url.pathname === "/v1/auth/me" && request.method === "GET") {
      const user = await authenticate(request,env);
      if (!user) return json({ error: "Authentication required." },401,origin);
      return json({ user:{id:user.id,email:user.email,emailVerified:!!user.email_verified_at,username:user.username,displayName:user.display_name} },200,origin);
    }

    if (url.pathname === "/v1/auth/logout" && request.method === "POST") {
      const authorization = request.headers.get("Authorization") || "";
      const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
      if (token) await env.DB.prepare("UPDATE sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL")
        .bind(nowIso(),await sha256(token)).run();
      return json({ message: "Signed out." },200,origin);
    }

    return json({ error: "Not found" },404,origin);
  }
};
