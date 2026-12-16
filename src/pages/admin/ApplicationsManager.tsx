import { FormEvent, useEffect, useState } from "react";
import { Check, ChevronDown, Clock3, MessageSquare, X } from "lucide-react";
import { supabase } from "../../lib/supabase";

type ApplicationStatus = "pending" | "reviewing" | "accepted" | "rejected";
type ApplicationFilter = "all" | ApplicationStatus;

function applicationFilter(value: string): ApplicationFilter {
  switch (value) {
    case "pending":
    case "reviewing":
    case "accepted":
    case "rejected":
      return value;
    default:
      return "all";
  }
}

interface Application {
  id: string;
  applicant_name: string;
  email: string;
  year_group: string;
  interests: string | null;
  previous_experience: string | null;
  motivation: string | null;
  status: ApplicationStatus;
  submitted_at: string;
}

interface ApplicationNote {
  id: string;
  note: string;
  created_at: string;
}

interface ApplicationsManagerProps {
  userId: string;
}

export function ApplicationsManager({ userId }: ApplicationsManagerProps) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<ApplicationFilter>("all");
  const [openApplication, setOpenApplication] = useState<string | null>(null);
  const [notes, setNotes] = useState<ApplicationNote[]>([]);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  async function loadApplications() {
    if (!supabase) {
      setLoading(false);
      setError("Supabase is not configured.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: loadError } = await supabase
        .from("joining_applications")
        .select(
          "id, applicant_name, email, year_group, interests, previous_experience, motivation, status, submitted_at",
        )
        .order("submitted_at", { ascending: false });
      if (loadError) throw loadError;
      setApplications((data ?? []) as Application[]);
      setError("");
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load applications.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadApplications();
  }, []);

  useEffect(() => {
    if (!openApplication || !supabase) {
      setNotes([]);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const { data, error: notesError } = await supabase
          .from("application_notes")
          .select("id, note, created_at")
          .eq("application_id", openApplication)
          .order("created_at", { ascending: false });
        if (!active) return;
        if (notesError) throw notesError;
        setNotes(data ?? []);
      } catch (notesError: unknown) {
        if (active) {
          setError(
            notesError instanceof Error
              ? notesError.message
              : "Unable to load private notes.",
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [openApplication]);

  async function changeStatus(id: string, status: ApplicationStatus) {
    if (!supabase) return;
    try {
      const { error: updateError } = await supabase
        .from("joining_applications")
        .update({ status })
        .eq("id", id);
      if (updateError) throw updateError;
      setApplications((current) =>
        current.map((application) =>
          application.id === id ? { ...application, status } : application,
        ),
      );
      setError("");
    } catch (updateError: unknown) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Unable to update application status.",
      );
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !openApplication || !noteText.trim()) return;
    setSavingNote(true);
    try {
      const { data, error: insertError } = await supabase
        .from("application_notes")
        .insert({
          application_id: openApplication,
          author_id: userId,
          note: noteText.trim(),
        })
        .select("id, note, created_at")
        .single();
      if (insertError) throw insertError;
      setNotes((current) => [data, ...current]);
      setNoteText("");
      setError("");
    } catch (insertError: unknown) {
      setError(
        insertError instanceof Error
          ? insertError.message
          : "Unable to save private note.",
      );
    } finally {
      setSavingNote(false);
    }
  }

  const visibleApplications =
    filter === "all"
      ? applications
      : applications.filter((application) => application.status === filter);

  return (
    <div className="admin-panel-stack">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">MEMBER INBOX</span>
          <h2>Applications</h2>
          <p>Review new applications, keep private notes, and update progress.</p>
        </div>
        <span className="admin-count">{applications.length} total</span>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="admin-toolbar">
        <label>
          Show
          <select
            value={filter}
            onChange={(event) => setFilter(applicationFilter(event.target.value))}
          >
            <option value="all">All applications</option>
            <option value="pending">Pending</option>
            <option value="reviewing">Reviewing</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
        <button className="button secondary compact-button" onClick={loadApplications}>
          Refresh
        </button>
      </div>
      {loading ? (
        <p className="admin-loading" role="status">Loading applications…</p>
      ) : visibleApplications.length === 0 ? (
        <div className="admin-empty">
          <MessageSquare size={28} />
          <h3>No applications in this view</h3>
          <p>New submissions will appear here as soon as someone applies.</p>
        </div>
      ) : (
        <div className="admin-record-list">
          {visibleApplications.map((application) => {
            const expanded = openApplication === application.id;
            return (
              <article className="admin-record-card" key={application.id}>
                <div className="admin-record-topline">
                  <div>
                    <span className={`admin-status ${application.status}`}>
                      {application.status}
                    </span>
                    <h3>{application.applicant_name}</h3>
                    <p>
                      {application.year_group} ·{" "}
                      <a href={`mailto:${application.email}`}>
                        {application.email}
                      </a>
                    </p>
                  </div>
                  <span className="admin-date">
                    {new Date(application.submitted_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="admin-record-copy">
                  <p><b>Interests</b>{application.interests || "Not provided"}</p>
                  <p><b>Experience</b>{application.previous_experience || "Not provided"}</p>
                  <p><b>Why they want to join</b>{application.motivation || "Not provided"}</p>
                </div>
                <div className="admin-record-actions">
                  {application.status !== "reviewing" && (
                    <button
                      className="button secondary compact-button"
                      onClick={() => changeStatus(application.id, "reviewing")}
                    >
                      <Clock3 size={15} /> Mark reviewing
                    </button>
                  )}
                  {application.status !== "accepted" && (
                    <button
                      className="button primary compact-button"
                      onClick={() => changeStatus(application.id, "accepted")}
                    >
                      <Check size={15} /> Accept
                    </button>
                  )}
                  {application.status !== "rejected" && (
                    <button
                      className="button secondary compact-button"
                      onClick={() => changeStatus(application.id, "rejected")}
                    >
                      <X size={15} /> Decline
                    </button>
                  )}
                  <button
                    className="button secondary compact-button"
                    aria-expanded={expanded}
                    onClick={() =>
                      setOpenApplication(expanded ? null : application.id)
                    }
                  >
                    <MessageSquare size={15} /> Notes
                    <ChevronDown size={15} />
                  </button>
                </div>
                {expanded && (
                  <div className="admin-notes">
                    <form onSubmit={addNote}>
                      <label>
                        Private staff note
                        <textarea
                          rows={2}
                          value={noteText}
                          onChange={(event) => setNoteText(event.target.value)}
                          required
                        />
                      </label>
                      <button
                        className="button primary compact-button"
                        disabled={savingNote || !noteText.trim()}
                      >
                        {savingNote ? "Saving…" : "Add note"}
                      </button>
                    </form>
                    {notes.map((note) => (
                      <p className="admin-note" key={note.id}>
                        {note.note}
                        <small>{new Date(note.created_at).toLocaleString()}</small>
                      </p>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
