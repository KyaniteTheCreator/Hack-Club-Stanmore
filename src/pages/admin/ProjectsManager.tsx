import { useEffect, useState } from "react";
import { Check, ExternalLink, Image, X } from "lucide-react";
import { supabase } from "../../lib/supabase";

type ReviewStatus = "pending" | "approved" | "rejected" | "archived";

interface ProjectSubmission {
  id: string;
  project_name: string;
  creator_name: string;
  description: string;
  cover_image_url: string | null;
  additional_images: unknown;
  video_urls: unknown;
  technologies: string | null;
  github_url: string | null;
  live_url: string | null;
  review_status: ReviewStatus;
  submitted_at: string;
}

export function ProjectsManager() {
  const [submissions, setSubmissions] = useState<ProjectSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | ReviewStatus>("pending");

  async function loadSubmissions() {
    if (!supabase) {
      setLoading(false);
      setError("Supabase is not configured.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: loadError } = await supabase
        .from("project_submissions")
        .select(
          "id, project_name, creator_name, description, cover_image_url, additional_images, video_urls, technologies, github_url, live_url, review_status, submitted_at",
        )
        .order("submitted_at", { ascending: false });
      if (loadError) throw loadError;
      setSubmissions((data ?? []) as ProjectSubmission[]);
      setError("");
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load project submissions.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSubmissions();
  }, []);

  async function review(
    submission: ProjectSubmission,
    status: Exclude<ReviewStatus, "pending">,
  ) {
    if (!supabase) return;
    setSavingId(submission.id);
    setError("");
    try {
      if (status === "approved") {
        const { error: publishError } = await supabase
          .from("published_projects")
          .upsert(
            {
              submission_id: submission.id,
              title: submission.project_name,
              creator_name: submission.creator_name,
              description: submission.description,
              cover_image_url: submission.cover_image_url,
              additional_images: submission.additional_images ?? [],
              video_urls: submission.video_urls ?? [],
              technologies: submission.technologies,
              github_url: submission.github_url,
              live_url: submission.live_url,
            },
            { onConflict: "submission_id" },
          );
        if (publishError) throw publishError;
      } else {
        const { error: unpublishError } = await supabase
          .from("published_projects")
          .delete()
          .eq("submission_id", submission.id);
        if (unpublishError) throw unpublishError;
      }

      const { error: updateError } = await supabase
        .from("project_submissions")
        .update({
          review_status: status,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", submission.id);
      if (updateError) throw updateError;

      setSubmissions((current) =>
        current.map((item) =>
          item.id === submission.id ? { ...item, review_status: status } : item,
        ),
      );
    } catch (reviewError: unknown) {
      setError(
        reviewError instanceof Error
          ? reviewError.message
          : "Unable to update this project.",
      );
    } finally {
      setSavingId(null);
    }
  }

  const visibleSubmissions =
    filter === "all"
      ? submissions
      : submissions.filter((submission) => submission.review_status === filter);
  const pendingCount = submissions.filter(
    (submission) => submission.review_status === "pending",
  ).length;

  return (
    <div className="admin-panel-stack">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">COMMUNITY GALLERY</span>
          <h2>Project review</h2>
          <p>Approve projects to publish them to the public gallery.</p>
        </div>
        <span className="admin-count">{pendingCount} awaiting review</span>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="admin-toolbar">
        <label>
          Show
          <select
            value={filter}
            onChange={(event) =>
              setFilter(
                event.target.value === "all" ||
                  event.target.value === "pending" ||
                  event.target.value === "approved" ||
                  event.target.value === "rejected" ||
                  event.target.value === "archived"
                  ? event.target.value
                  : "pending",
              )
            }
          >
            <option value="pending">Pending</option>
            <option value="all">All submissions</option>
            <option value="approved">Published</option>
            <option value="rejected">Rejected</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <button className="button secondary compact-button" onClick={loadSubmissions}>
          Refresh
        </button>
      </div>
      {loading ? (
        <p className="admin-loading" role="status">Loading projects…</p>
      ) : visibleSubmissions.length === 0 ? (
        <div className="admin-empty">
          <Image size={28} />
          <h3>No projects in this view</h3>
          <p>New project submissions will appear here for review.</p>
        </div>
      ) : (
        <div className="admin-record-list">
          {visibleSubmissions.map((submission) => (
            <article className="admin-record-card" key={submission.id}>
              <div className="admin-record-topline">
                <div>
                  <span className={`admin-status ${submission.review_status}`}>
                    {submission.review_status}
                  </span>
                  <h3>{submission.project_name}</h3>
                  <p>by {submission.creator_name}</p>
                </div>
                <span className="admin-date">
                  {new Date(submission.submitted_at).toLocaleDateString()}
                </span>
              </div>
              <p className="project-submission-description">
                {submission.description}
              </p>
              <div className="project-submission-meta">
                {submission.technologies && <span>{submission.technologies}</span>}
                {submission.github_url && (
                  <a href={submission.github_url} target="_blank" rel="noreferrer">
                    Source <ExternalLink size={14} />
                  </a>
                )}
                {submission.live_url && (
                  <a href={submission.live_url} target="_blank" rel="noreferrer">
                    Live project <ExternalLink size={14} />
                  </a>
                )}
              </div>
              <div className="admin-record-actions">
                {submission.review_status !== "approved" && (
                  <button
                    className="button primary compact-button"
                    disabled={savingId === submission.id}
                    onClick={() => review(submission, "approved")}
                  >
                    <Check size={15} />
                    {savingId === submission.id ? "Publishing…" : "Approve & publish"}
                  </button>
                )}
                {submission.review_status !== "rejected" && (
                  <button
                    className="button secondary compact-button"
                    disabled={savingId === submission.id}
                    onClick={() => review(submission, "rejected")}
                  >
                    <X size={15} /> Reject
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
