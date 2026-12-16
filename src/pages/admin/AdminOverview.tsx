import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Code2,
  FileText,
  Users,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import type { AdminPanelSettings } from "../../data/adminPanelSettings";
import type { AdminSectionId, OverviewCardId } from "../../data/adminPanelSettings";

type AdminPanelId = Exclude<AdminSectionId, "overview" | "leaderboard" | "users" | "settings">;

interface OverviewProps {
  onNavigate: (panel: AdminPanelId) => void;
  settings: Pick<
    AdminPanelSettings,
    | "dashboardTitle"
    | "overviewSubtitle"
    | "showOverviewStats"
    | "showQuickActions"
    | "overviewCards"
    | "quickActions"
  >;
}

interface Counts {
  applications: number | null;
  projects: number | null;
  schedules: number | null;
}

const initialCounts: Counts = {
  applications: null,
  projects: null,
  schedules: null,
};

const overviewCardIcons: Record<OverviewCardId, ReactNode> = {
  applications: <Users size={16} />,
  projects: <Code2 size={16} />,
  schedules: <CalendarDays size={16} />,
};

const quickActionIcons = {
  content: <FileText />,
  resources: <BookOpen />,
  schedules: <CalendarDays />,
  projects: <Code2 />,
  applications: <Users />,
};

export function AdminOverview({ onNavigate, settings }: OverviewProps) {
  const [counts, setCounts] = useState(initialCounts);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setError("Supabase is not configured.");
      return;
    }

    let active = true;
    void (async () => {
      try {
        const [applications, projects, schedules] = await Promise.all([
          supabase
            .from("joining_applications")
            .select("id", { count: "exact", head: true }),
          supabase
            .from("project_submissions")
            .select("id", { count: "exact", head: true })
            .eq("review_status", "pending"),
          supabase
            .from("schedules")
            .select("id", { count: "exact", head: true })
            .eq("status", "draft"),
        ]);
        if (!active) return;
        const firstError =
          applications.error ?? projects.error ?? schedules.error;
        if (firstError) throw firstError;
        setCounts({
          applications: applications.count ?? 0,
          projects: projects.count ?? 0,
          schedules: schedules.count ?? 0,
        });
      } catch (loadError: unknown) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load dashboard counts.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="admin-panel-stack">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">YOUR WORKSPACE</span>
          <h2>{settings.dashboardTitle}</h2>
          <p>{settings.overviewSubtitle}</p>
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {settings.showOverviewStats && (
        <div className="admin-stats">
          {settings.overviewCards.map((card) => (
            <article key={card.id}>
              <span>{overviewCardIcons[card.id]} {card.label}</span>
              <strong>{loading ? "…" : counts[card.id] ?? "—"}</strong>
              <small>{card.caption}</small>
            </article>
          ))}
        </div>
      )}

      {settings.showQuickActions && (
        <>
          <div className="admin-section-heading">
            <div>
              <span className="kicker">QUICK ACTIONS</span>
              <h3>Pick up where you left off</h3>
            </div>
          </div>
          <div className="admin-quick-grid">
            {settings.quickActions.map((action) => (
              <button
                key={action.id}
                onClick={() => onNavigate(action.id)}
              >
                {quickActionIcons[action.id]}
                <span>
                  <b>{action.label}</b>
                  <small>{action.description}</small>
                </span>
                <ArrowRight />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
