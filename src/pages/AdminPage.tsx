import { FormEvent, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowUpRight,
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Code2,
  FileText,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
  Trophy,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { supabase } from "../lib/supabase";
import { useTheme } from "../lib/useTheme";
import {
  adminSectionIds,
  defaultAdminPanelSettings,
  normalizeAdminPanelSettings,
  type AdminPanelSettings,
  type AdminSectionId,
} from "../data/adminPanelSettings";
import { AdminPanelEditor } from "./admin/AdminPanelEditor";
import { AdminOverview } from "./admin/AdminOverview";
import { ApplicationsManager } from "./admin/ApplicationsManager";
import { HomeContentEditor } from "./admin/HomeContentEditor";
import { LeaderboardPanel } from "./admin/LeaderboardPanel";
import { ProjectsManager } from "./admin/ProjectsManager";
import { ResourcesManager } from "./admin/ResourcesManager";
import { ScheduleManager } from "./admin/ScheduleManager";
import { UsersManager } from "./admin/UsersManager";

const adminPanelIcons = {
  overview: <LayoutDashboard />,
  content: <FileText />,
  resources: <BookOpen />,
  schedules: <CalendarDays />,
  projects: <Code2 />,
  applications: <Users />,
  leaderboard: <Trophy />,
  users: <Users />,
  settings: <Settings />,
} satisfies Record<AdminSectionId, ReactNode>;

export function AdminPage() {
  const { theme, toggleTheme } = useTheme();
  const [settings, setSettings] = useState<AdminPanelSettings>(
    defaultAdminPanelSettings,
  );
  const [settingsReady, setSettingsReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [accessRole, setAccessRole] = useState<"administrator" | "editor" | null>(
    null,
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<AdminSectionId>("overview");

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
      setAccessRole(null);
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
          setAccessRole(null);
        } else if (
          (profile?.role === "administrator" || profile?.role === "editor") &&
          !profile.disabled
        ) {
          setError("");
          setAccessRole(profile.role);
        } else {
          setError("This account does not have staff access.");
          setAccessRole(null);
        }
        setCheckingAccess(false);
      } catch (profileError: unknown) {
        if (!active) return;
        const message =
          profileError instanceof Error
            ? profileError.message
            : "Unable to verify administrator access.";
        setError(message);
        setAccessRole(null);
        setCheckingAccess(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    if (accessRole !== "administrator") {
      if (accessRole === "editor") setSettingsReady(true);
      return;
    }
    if (!supabase) {
      setSettingsReady(true);
      return;
    }

    let active = true;
    void (async () => {
      try {
        const { data, error: settingsError } = await supabase
          .from("homepage_content")
          .select("content")
          .eq("id", "admin-settings")
          .maybeSingle();
        if (!active) return;
        if (settingsError) throw settingsError;
        if (data) setSettings(normalizeAdminPanelSettings(data.content));
      } catch (settingsError: unknown) {
        if (active) {
          setError(
            settingsError instanceof Error
              ? settingsError.message
              : "Unable to load admin panel settings.",
          );
        }
      } finally {
        if (active) setSettingsReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [accessRole]);

  const visibleSectionIds = new Set<string>(
    accessRole === "administrator"
      ? adminSectionIds
      : ["overview", "resources", "schedules", "projects", "applications"],
  );
  const adminPanels = settings.navigationOrder
    .filter((id) => visibleSectionIds.has(id))
    .map((id) => ({
      id,
      label: settings.navigationLabels[id],
      icon: adminPanelIcons[id],
    }));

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

  if (
    !authReady ||
    checkingAccess ||
    (accessRole === "administrator" && !settingsReady)
  ) {
    return (
      <Page>
        <div className="admin-login" role="status">
          Checking administrator access…
        </div>
      </Page>
    );
  }

  if (!session || !accessRole) {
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

  if (panel === "content") {
    return (
      <HomeContentEditor
        onDone={() => setPanel("overview")}
        onNavigateToPanel={setPanel}
      />
    );
  }

  return (
    <Page wide className="admin-page">
      <div className="admin-shell cms-shell">
        <aside className="admin-sidebar">
          <Link className="admin-brand" to="/">
            <span>HCS</span>
            <small>{settings.brandName}</small>
          </Link>
          <nav aria-label="Admin sections">
            {adminPanels.map((item) => (
              <button
                key={item.id}
                className={panel === item.id ? "active" : ""}
                onClick={() => setPanel(item.id)}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
          <div className="admin-sidebar-footer">
            <div className="admin-user">
              <span>{session.user.email?.slice(0, 1).toUpperCase() ?? "A"}</span>
              <div>
                <b>{accessRole === "administrator" ? "Administrator" : "Editor"}</b>
                <small>{session.user.email}</small>
              </div>
            </div>
            <button className="admin-logout" onClick={logout}>
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </aside>
        <section className="admin-main">
          <header className="admin-topbar">
            {panel !== "overview" && (
              <button
                type="button"
                className="admin-back-button"
                onClick={() => setPanel("overview")}
              >
                <ArrowLeft size={16} /> Dashboard
              </button>
            )}
            <span><span className="live-dot" /> Workspace connected</span>
            <button
              className="icon-button admin-theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
              <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
            </button>
            <Link to="/">
              View website <ArrowUpRight size={16} />
            </Link>
          </header>
          {panel === "overview" && (
            <AdminOverview
              onNavigate={(nextPanel) => setPanel(nextPanel)}
              settings={settings}
            />
          )}
          {panel === "schedules" && (
            <ScheduleManager userId={session.user.id} />
          )}
          {panel === "projects" && (
            <ProjectsManager canAssignOwners={accessRole === "administrator"} />
          )}
          {panel === "resources" && <ResourcesManager />}
          {panel === "applications" && (
            <ApplicationsManager
              userId={session.user.id}
              canManageNotes={accessRole === "administrator"}
            />
          )}
          {panel === "leaderboard" && <LeaderboardPanel />}
          {panel === "users" && (
            <UsersManager currentUserId={session.user.id} />
          )}
          {panel === "settings" && (
            <AdminPanelEditor settings={settings} onSaved={setSettings} />
          )}
        </section>
      </div>
    </Page>
  );
}
