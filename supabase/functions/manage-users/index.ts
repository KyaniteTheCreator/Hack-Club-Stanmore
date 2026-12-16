import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const roles = new Set(["member", "editor", "administrator"]);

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
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) {
      return respond({ error: "Supabase function secrets are not configured." }, 500);
    }

    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return respond({ error: "Sign in as an administrator." }, 401);
    }
    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) {
      return respond({ error: "Your session is invalid or expired." }, 401);
    }

    const adminClient = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: caller, error: profileError } = await adminClient
      .from("profiles")
      .select("role, disabled")
      .eq("id", authData.user.id)
      .single();
    if (profileError || caller?.role !== "administrator" || caller.disabled) {
      return respond({ error: "Administrator access is required." }, 403);
    }

    const requestBody: unknown = await request.json();
    if (
      requestBody === null ||
      typeof requestBody !== "object" ||
      Array.isArray(requestBody)
    ) {
      return respond({ error: "Request body must be an object." }, 400);
    }
    const body = requestBody as Record<string, unknown>;
    if (body.action === "list") {
      const { data, error } = await adminClient.auth.admin.listUsers({
        page: 1,
        perPage: 100,
      });
      if (error) return respond({ error: error.message }, 400);
      const ids = data.users.map((account) => account.id);
      const { data: profiles, error: profilesError } = ids.length
        ? await adminClient
            .from("profiles")
            .select("id, real_name, username, role, disabled, created_at")
            .in("id", ids)
        : { data: [], error: null };
      if (profilesError) return respond({ error: profilesError.message }, 400);

      const byId = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
      return respond({
        users: data.users.map((account) => {
          const profile = byId.get(account.id);
          return {
            id: account.id,
            email: account.email ?? "",
            real_name: profile?.real_name ?? "",
            username: profile?.username ?? null,
            role: profile?.role ?? "member",
            disabled: profile?.disabled ?? false,
            created_at: account.created_at,
          };
        }),
      });
    }

    if (body.action === "invite") {
      const email = typeof body.email === "string" ? body.email.trim() : "";
      const realName = typeof body.real_name === "string" ? body.real_name.trim() : "";
      const role = typeof body.role === "string" ? body.role : "";
      if (!email || !email.includes("@") || !roles.has(role)) {
        return respond({ error: "Provide a valid email address and role." }, 400);
      }

      const { data, error } = await adminClient.auth.admin.inviteUserByEmail(
        email,
        { data: { full_name: realName } },
      );
      if (error) return respond({ error: error.message }, 400);
      if (!data.user) {
        return respond({ error: "Invitation did not return a user account." }, 500);
      }
      const { error: updateError } = await adminClient
        .from("profiles")
        .upsert({
          id: data.user.id,
          real_name: realName || null,
          role,
          disabled: false,
        });
      if (updateError) {
        return respond(
          { error: `Invitation sent, but the profile role could not be set: ${updateError.message}` },
          500,
        );
      }
      return respond({ id: data.user.id, message: "Invitation sent." });
    }

    if (body.action === "update") {
      const id = typeof body.id === "string" ? body.id : "";
      const role = typeof body.role === "string" ? body.role : "";
      const realName = typeof body.real_name === "string" ? body.real_name.trim() : "";
      const disabled = typeof body.disabled === "boolean" ? body.disabled : null;
      if (!id || !roles.has(role) || disabled === null) {
        return respond({ error: "Provide a user, valid role, and enabled state." }, 400);
      }
      if (
        id === authData.user.id &&
        (role !== "administrator" || disabled)
      ) {
        return respond({ error: "You cannot remove your own administrator access." }, 400);
      }

      const { data: target, error: targetError } = await adminClient
        .from("profiles")
        .select("id, role, disabled")
        .eq("id", id)
        .maybeSingle();
      if (targetError) return respond({ error: targetError.message }, 400);
      if (!target) return respond({ error: "User profile was not found." }, 404);
      if (
        target.role === "administrator" &&
        !target.disabled &&
        (role !== "administrator" || disabled)
      ) {
        const { count, error: countError } = await adminClient
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "administrator")
          .eq("disabled", false);
        if (countError) return respond({ error: countError.message }, 400);
        if ((count ?? 0) <= 1) {
          return respond({ error: "At least one active administrator must remain." }, 400);
        }
      }

      const { error: updateError } = await adminClient
        .from("profiles")
        .update({ role, real_name: realName || null, disabled })
        .eq("id", id);
      if (updateError) return respond({ error: updateError.message }, 400);
      return respond({ message: "User updated." });
    }

    return respond({ error: "Unknown action." }, 400);
  } catch (error: unknown) {
    return respond(
      { error: error instanceof Error ? error.message : "Unexpected function error." },
      500,
    );
  }
});
