import { FormEvent, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { CalendarDays, Code2, LogOut, Trophy, Users } from "lucide-react";
import { Page } from "../components/ui/Page";
import { supabase } from "../lib/supabase";

export function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [panel, setPanel] = useState("Overview");

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;
    void supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return;
        if (sessionError) setError(sessionError.message);
        setSession(data.session);
        setAuthReady(true);
      })
      .catch((sessionError: unknown) => {
        if (!active) return;
        setError(
          sessionError instanceof Error
            ? sessionError.message
            : "Unable to check your sign-in status.",
        );
        setAuthReady(true);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
      setError("");
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!session || !client) {
      setIsAdmin(false);
      setCheckingAccess(false);
      return;
    }

    let active = true;
    setCheckingAccess(true);
    void (async () => {
      try {
        const { data: profile, error: profileError } = await client
          .from("profiles")
          .select("role, disabled")
          .eq("id", session.user.id)
          .maybeSingle();
        if (!active) return;
        if (profileError) {
          setError(`Unable to verify administrator access: ${profileError.message}`);
          setIsAdmin(false);
        } else if (profile?.role === "administrator" && !profile.disabled) {
          setError("");
          setIsAdmin(true);
        } else {
          setError("This account does not have administrator access.");
          setIsAdmin(false);
        }
        setCheckingAccess(false);
      } catch (profileError: unknown) {
        if (!active) return;
        const message =
          profileError instanceof Error
            ? profileError.message
            : "Unable to verify administrator access.";
        setError(message);
        setIsAdmin(false);
        setCheckingAccess(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [session]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (!supabase) {
      setError("Supabase authentication is not configured.");
      return;
    }

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (authError) setError(authError.message);
    } catch (loginError: unknown) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Unable to sign in. Please try again.",
      );
    }
  }

  async function logout() {
    if (!supabase) return;
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) setError(signOutError.message);
    } catch (signOutError: unknown) {
      setError(
        signOutError instanceof Error
          ? signOutError.message
          : "Unable to sign out. Please try again.",
      );
    }
  }

  if (!authReady || checkingAccess) {
    return (
      <Page>
        <div className="admin-login" role="status">
          Checking administrator access…
        </div>
      </Page>
    );
  }

  if (!session || !isAdmin) {
    return (
      <Page>
        <div className="admin-login">
          <span className="kicker">ADMINISTRATION</span>
          <h1>{session ? "Access denied." : "Sign in."}</h1>
          {error && <div className="form-error" role="alert">{error}</div>}
          {!supabase && (
            <div className="form-error" role="alert">
              Supabase authentication is not configured for this site.
            </div>
          )}
          {session ? (
            <button className="button primary" onClick={logout}>
              Sign out <LogOut size={16} />
            </button>
          ) : (
            <form className="form-card" onSubmit={login}>
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              <button className="button primary" disabled={!supabase}>
                Continue
              </button>
            </form>
          )}
        </div>
      </Page>
    );
  }

  return (
    <Page wide>
      <div className="admin-shell">
        <aside>
          <b>HCS / CMS</b>
          {[
            ["Overview", <CalendarDays key="overview" />],
            ["Schedules", <CalendarDays key="schedules" />],
            ["Projects", <Code2 key="projects" />],
            ["Applications", <Users key="applications" />],
            ["Leaderboard", <Trophy key="leaderboard" />],
          ].map(([name, icon]) => (
            <button
              key={String(name)}
              className={panel === name ? "active" : ""}
              onClick={() => setPanel(String(name))}
            >
              {icon}
              {name}
            </button>
          ))}
        </aside>
        <section>
          <span className="kicker">DASHBOARD</span>
          <h1>{panel}</h1>
          <div className="admin-stats">
            <article>
              <span>Joining applications</span>
              <strong>—</strong>
              <small>Supabase required</small>
            </article>
            <article>
              <span>Project submissions</span>
              <strong>—</strong>
              <small>Supabase required</small>
            </article>
            <article>
              <span>Schedule drafts</span>
              <strong>—</strong>
              <small>Supabase required</small>
            </article>
          </div>
          <div className="setup-note">
            This dashboard uses Supabase sessions and requires database
            migrations and role policies. Counts are not fabricated.
          </div>
        </section>
      </div>
    </Page>
  );
}
