import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !anonKey) return respond({ error: "Members Hub is not configured." }, 503);

    const body = await request.json();
    if (body?.action !== "verify" || typeof body.code !== "string") {
      return respond({ error: "Provide an access code." }, 400);
    }

    const attemptKey = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      ?? request.headers.get("x-real-ip")
      ?? "unknown";
    const client = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await client.rpc("verify_member_code", {
      p_code: body.code,
      p_attempt_key: attemptKey,
    });
    if (error) return respond({ error: "Unable to verify the access code." }, 500);
    if (!data?.ok) return respond({ error: data?.error ?? "Invalid access code." }, 401);
    return respond({ token: data.token });
  } catch {
    return respond({ error: "Unable to process the request." }, 400);
  }
});
