import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Sign in to DANEGRAM to use Danegram AI." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  let publishableKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!publishableKey) {
    try {
      const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
      publishableKey = keys.default ?? "";
    } catch {
      publishableKey = "";
    }
  }
  if (!supabaseUrl || !publishableKey) {
    return json({ error: "DANEGRAM AI authentication is not configured." }, 503);
  }

  const token = authorization.slice("Bearer ".length);
  const supabase = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !userData.user) {
    return json({ error: "Your DANEGRAM session is invalid. Please sign in again." }, 401);
  }

  let body: { message?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Send a valid message." }, 400);
  }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return json({ error: "Write a message first." }, 400);
  if (message.length > 4000) return json({ error: "Please keep each message under 4,000 characters." }, 413);

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  const model = Deno.env.get("OPENAI_MODEL");
  if (!apiKey || !model) {
    return json({
      error: "DANEGRAM AI is not connected yet. The server needs its AI provider key and model configuration.",
      code: "AI_PROVIDER_NOT_CONFIGURED",
    }, 503);
  }

  const instructions = [
    "You are DANEGRAM AI, the independent AI assistant built into DANEGRAM, a global social platform.",
    "Identify yourself as DANEGRAM AI. Be helpful, warm, clear, and honest about uncertainty.",
    "Help members understand DANEGRAM, learn, write, translate, summarise, plan, create content, and support creator and business workflows.",
    "Do not claim to have accessed a member's account, messages, wallet, private data, or performed platform actions unless an authorized tool actually did so.",
    "Never ask for passwords, one-time codes, API keys, or payment card details.",
    "Do not publish, message other members, spend money, or change account settings. Explain how the member can do these actions themselves.",
    "For questions about current events or changing facts, say when you cannot verify live information."
  ].join(" ");

  try {
    const aiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        instructions,
        input: message,
        max_output_tokens: 700,
        store: false,
      }),
    });

    const payload = await aiResponse.json().catch(() => ({}));
    if (!aiResponse.ok) {
      console.error("DANEGRAM AI provider error", aiResponse.status, payload?.error?.type ?? "unknown");
      return json({ error: "DANEGRAM AI could not answer right now. Please try again shortly." }, 502);
    }

    const reply = (payload.output ?? [])
      .filter((item: { type?: string }) => item.type === "message")
      .flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content ?? [])
      .filter((part: { type?: string; text?: string }) => part.type === "output_text")
      .map((part: { text?: string }) => part.text ?? "")
      .join("\n")
      .trim();

    if (!reply) return json({ error: "DANEGRAM AI returned an empty response. Please try again." }, 502);
    return json({ reply, assistant: "DANEGRAM AI" });
  } catch (error) {
    console.error("DANEGRAM AI request failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "DANEGRAM AI is temporarily unavailable. Please try again." }, 502);
  }
});
