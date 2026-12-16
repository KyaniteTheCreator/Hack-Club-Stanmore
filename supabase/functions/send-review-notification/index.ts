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

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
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
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const emailFrom = Deno.env.get("EMAIL_FROM");
    if (!url || !anonKey || !serviceKey) {
      return respond({ error: "Supabase function secrets are not configured." }, 500);
    }
    if (!resendKey || !emailFrom) {
      return respond(
        { error: "Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM." },
        503,
      );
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
    const { data: adminProfile, error: profileError } = await adminClient
      .from("profiles")
      .select("role, disabled")
      .eq("id", authData.user.id)
      .single();
    if (
      profileError ||
      (adminProfile?.role !== "administrator" &&
        adminProfile?.role !== "editor") ||
      adminProfile.disabled
    ) {
      return respond({ error: "Staff access is required." }, 403);
    }

    const body = await request.json();
    const kind = body.kind;
    const id = typeof body.id === "string" ? body.id : "";
    const status = body.status;
    if (
      !id ||
      (kind !== "application" && kind !== "project") ||
      (status !== "accepted" && status !== "rejected" && status !== "approved")
    ) {
      return respond({ error: "Invalid review notification request." }, 400);
    }

    let recipient: string | null = null;
    let recipientName = "there";
    let subjectType = "";
    if (kind === "application") {
      if (status !== "accepted" && status !== "rejected") {
        return respond({ error: "Invalid application status." }, 400);
      }
      const { data, error } = await adminClient
        .from("joining_applications")
        .select("applicant_name, email, status")
        .eq("id", id)
        .single();
      if (error) return respond({ error: error.message }, 404);
      if (data.status !== status) {
        return respond({ error: "The application status has changed." }, 409);
      }
      recipient = data.email;
      recipientName = data.applicant_name || recipientName;
      subjectType = "membership application";
    } else {
      if (status !== "approved" && status !== "rejected") {
        return respond({ error: "Invalid project status." }, 400);
      }
      const { data, error } = await adminClient
        .from("project_submissions")
        .select("id, project_name, owner_id, review_status")
        .eq("id", id)
        .single();
      if (error) return respond({ error: error.message }, 404);
      if (data.review_status !== status) {
        return respond({ error: "The project status has changed." }, 409);
      }
      if (!data.owner_id) {
        return respond(
          { error: "This older project has no linked account. Link an owner before sending email." },
          422,
        );
      }
      const { data: ownerData, error: ownerError } =
        await adminClient.auth.admin.getUserById(data.owner_id);
      if (ownerError) return respond({ error: ownerError.message }, 404);
      recipient = ownerData.user.email ?? null;
      recipientName =
        typeof ownerData.user.user_metadata.full_name === "string"
          ? ownerData.user.user_metadata.full_name
          : recipientName;
      subjectType = `project "${data.project_name}"`;
    }

    if (!recipient) {
      return respond({ error: "No notification email address is available." }, 422);
    }

    const approved = status === "accepted" || status === "approved";
    const siteUrl =
      Deno.env.get("SITE_URL") ??
      "https://kyanitethecreator.github.io/Hack-Club-Stanmore";
    const accountUrl = `${siteUrl.replace(/\/+$/, "")}/account`;
    const outcome = approved ? "approved" : "not approved";
    const subject = `Hack Club Stanmore: your ${subjectType} was ${outcome}`;
    const html = `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#17171d">
        <h1 style="font-size:24px">Hello ${escapeHtml(recipientName)},</h1>
        <p>Your ${escapeHtml(subjectType)} has been <strong>${outcome}</strong>.</p>
        <p>Sign in to your member account to see its current status and manage your projects.</p>
        <p><a href="${escapeHtml(accountUrl)}">Open your member account</a></p>
        <p>Hack Club Stanmore</p>
      </div>
    `;

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [recipient],
        subject,
        html,
      }),
    });
    if (!emailResponse.ok) {
      console.error("Email provider rejected notification:", emailResponse.status);
      return respond({ error: "The email provider could not send the notification." }, 502);
    }

    return respond({ message: "Decision email sent." });
  } catch (error: unknown) {
    console.error("Review notification failed:", error);
    return respond(
      { error: error instanceof Error ? error.message : "Unexpected function error." },
      500,
    );
  }
});
