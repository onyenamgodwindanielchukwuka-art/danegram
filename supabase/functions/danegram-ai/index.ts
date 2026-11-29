import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return json({ error: "Sign in to use DANEGRAM AI." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const openAiKey = Deno.env.get("OPENAI_API_KEY");
    if (!supabaseUrl || !anonKey) {
      console.error("Missing Supabase function environment configuration.");
      return json({ error: "DANEGRAM AI is not configured yet." }, 503);
    }
    if (!openAiKey) {
      return json({ error: "DANEGRAM AI is awaiting its provider key. Please try again later." }, 503);
    }

    const token = authorization.slice("Bearer ".length);
    const supabase = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Your session is invalid. Please sign in again." }, 401);

    const body = await req.json().catch(() => null);
    const incoming = Array.isArray(body?.messages) ? body.messages : [];
    const messages = incoming
      .filter((item: unknown) =>
        !!item && typeof item === "object" &&
        ["user", "assistant"].includes((item as { role?: string }).role || "") &&
        typeof (item as { content?: unknown }).content === "string"
      )
      .slice(-12)
      .map((item: { role: "user" | "assistant"; content: string }) => ({
        role: item.role,
        content: item.content.trim().slice(0, 4000),
      }))
      .filter((item: { content: string }) => item.content.length > 0);

    if (!messages.length || messages[messages.length - 1].role !== "user") {
      return json({ error: "Enter a message before sending." }, 400);
    }

    const model = Deno.env.get("DANEGRAM_AI_MODEL") || "gpt-6.2-astra";
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        instructions: [
          "You are DANEGRAM AI, the helpful assistant built into the DANEGRAM social platform.",
          "Identify yourself as DANEGRAM AI. Help members use DANEGRAM, learn, write, translate, plan, and create content.",
          "Be accurate, friendly, concise, and transparent about uncertainty. Do not claim to have performed actions you have not performed.",
          "Never request passwords, one-time codes, payment credentials, or secret keys.",
          "Do not claim access to a member's private messages, wallet, account records, or platform data unless an authorized feature explicitly provides that data.",
          "Before consequential actions such as publishing, messaging others, changing account settings, or spending money, require explicit confirmation through a separately authorized platform flow.",
        ].join(" "),
        input: messages,
        max_output_tokens: 900,
        store: false,
      }),
    });

    if (!upstream.ok) {
      const detail = await upstream.text();
      console.error("AI provider request failed:", upstream.status, detail.slice(0, 1000));
      if (upstream.status === 401 || upstream.status === 403) {
        return json({ error: "DANEGRAM AI provider authentication needs attention." }, 503);
      }
      if (upstream.status === 429) return json({ error: "DANEGRAM AI is busy. Please try again shortly." }, 429);
      return json({ error: "DANEGRAM AI could not complete that reply. Please try again." }, 502);
    }

    const result = await upstream.json();
    const reply = typeof result.output_text === "string"
      ? result.output_text.trim()
      : (result.output || [])
          .filter((item: { type?: string }) => item.type === "message")
          .flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content || [])
          .filter((item: { type?: string }) => item.type === "output_text")
          .map((item: { text?: string }) => item.text || "")
          .join("\n")
          .trim();

    if (!reply) return json({ error: "DANEGRAM AI returned an empty reply. Please try again." }, 502);
    return json({ reply, model, assistant: "DANEGRAM AI" });
  } catch (error) {
    console.error("DANEGRAM AI request error:", error);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
