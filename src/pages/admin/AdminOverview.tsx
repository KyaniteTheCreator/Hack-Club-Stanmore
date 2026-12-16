import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Code2,
  FileText,
  Users,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type AdminPanelId =
  | "content"
  | "schedules"
  | "projects"
  | "applications"
  | "leaderboard";

interface OverviewProps {
  onNavigate: (panel: AdminPanelId) => void;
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

export function AdminOverview({ onNavigate }: OverviewProps) {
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
          <h2>Overview</h2>
          <p>Manage the site, review submissions, and keep the club moving.</p>
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="admin-stats">
        <article>
          <span><Users size={16} /> Joining applications</span>
          <strong>{loading ? "…" : counts.applications ?? "—"}</strong>
          <small>All submissions</small>
        </article>
        <article>
          <span><Code2 size={16} /> Project submissions</span>
          <strong>{loading ? "…" : counts.projects ?? "—"}</strong>
          <small>Waiting for review</small>
        </article>
        <article>
          <span><CalendarDays size={16} /> Schedule drafts</span>
          <strong>{loading ? "…" : counts.schedules ?? "—"}</strong>
          <small>Not published yet</small>
        </article>
      </div>

      <div className="admin-section-heading">
        <div>
          <span className="kicker">QUICK ACTIONS</span>
          <h3>Pick up where you left off</h3>
        </div>
      </div>
      <div className="admin-quick-grid">
        <button onClick={() => onNavigate("content")}>
          <FileText />
          <span><b>Edit homepage</b><small>Update text and rearrange sections</small></span>
          <ArrowRight />
        </button>
        <button onClick={() => onNavigate("schedules")}>
          <CalendarDays />
          <span><b>Manage schedule</b><small>Create and publish club sessions</small></span>
          <ArrowRight />
        </button>
        <button onClick={() => onNavigate("projects")}>
          <Code2 />
          <span><b>Review projects</b><small>Approve work for the gallery</small></span>
          <ArrowRight />
        </button>
        <button onClick={() => onNavigate("applications")}>
          <Users />
          <span><b>Review applications</b><small>Follow up with new members</small></span>
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
