import { FormEvent, useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  Clock3,
  MessageSquare,
  Mail,
  Pencil,
  Save,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type ApplicationStatus = "pending" | "reviewing" | "accepted" | "rejected";
type ApplicationFilter = "open" | "all" | ApplicationStatus;
const clubRoles = ["Member", "Organizer", "Project Lead", "Visitor", "Test"] as const;

function applicationFilter(value: string): ApplicationFilter {
  switch (value) {
    case "open":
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
  club_role: string | null;
  submitted_at: string;
}

interface ApplicationNote {
  id: string;
  note: string;
  created_at: string;
}

interface ApplicationEditForm {
  applicant_name: string;
  email: string;
  year_group: string;
  interests: string;
  previous_experience: string;
  motivation: string;
}

interface ApplicationsManagerProps {
  userId: string;
  canManageNotes: boolean;
}

export function ApplicationsManager({
  userId,
  canManageNotes,
}: ApplicationsManagerProps) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<ApplicationFilter>("open");
  const [openApplication, setOpenApplication] = useState<string | null>(null);
  const [notes, setNotes] = useState<ApplicationNote[]>([]);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [editingApplication, setEditingApplication] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ApplicationEditForm | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [savingRoleId, setSavingRoleId] = useState<string | null>(null);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);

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
          "id, applicant_name, email, year_group, interests, previous_experience, motivation, status, club_role, submitted_at",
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
    if (!openApplication || !supabase || !canManageNotes) {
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
  }, [openApplication, canManageNotes]);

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
      setNotice("");
      if (status === "accepted" || status === "rejected") {
        await sendDecisionEmail(id, status);
      }
    } catch (updateError: unknown) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Unable to update application status.",
      );
    }
  }

  async function sendDecisionEmail(
    id: string,
    status: "accepted" | "rejected",
  ) {
    if (!supabase) return;
    setSendingEmailId(id);
    setError("");
    setNotice("");
    try {
      const { error: emailError } =
        await supabase.functions.invoke("send-review-notification", {
          body: { kind: "application", id, status },
        });
      if (emailError) throw emailError;
      setNotice("Decision email sent.");
    } catch (emailError: unknown) {
      setError(
        `Application status was saved, but the decision email failed: ${
          emailError instanceof Error
            ? emailError.message
            : "Unable to send email."
        }`,
      );
    } finally {
      setSendingEmailId(null);
    }
  }

  async function changeClubRole(id: string, clubRole: string | null) {
    if (!supabase) return;
    setSavingRoleId(id);
    setError("");
    try {
      const { error: updateError } = await supabase
        .from("joining_applications")
        .update({ club_role: clubRole })
        .eq("id", id);
      if (updateError) throw updateError;
      setApplications((current) =>
        current.map((application) =>
          application.id === id
            ? { ...application, club_role: clubRole }
            : application,
        ),
      );
    } catch (updateError: unknown) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Unable to update the applicant's club role.",
      );
    } finally {
      setSavingRoleId(null);
    }
  }

  function startEditing(application: Application) {
    setEditingApplication(application.id);
    setEditForm({
      applicant_name: application.applicant_name,
      email: application.email,
      year_group: application.year_group,
      interests: application.interests ?? "",
      previous_experience: application.previous_experience ?? "",
      motivation: application.motivation ?? "",
    });
    setError("");
  }

  async function saveApplicationEdit(
    event: FormEvent<HTMLFormElement>,
    applicationId: string,
  ) {
    event.preventDefault();
    if (!supabase || !editForm) return;
    if (
      !editForm.applicant_name.trim() ||
      !editForm.email.trim() ||
      !editForm.year_group.trim()
    ) {
      setError("Name, email, and year group are required.");
      return;
    }
    setSavingEdit(true);
    setError("");
    try {
      const { data, error: updateError } = await supabase
        .from("joining_applications")
        .update({
          applicant_name: editForm.applicant_name.trim(),
          email: editForm.email.trim(),
          year_group: editForm.year_group.trim(),
          interests: editForm.interests.trim() || null,
          previous_experience: editForm.previous_experience.trim() || null,
          motivation: editForm.motivation.trim() || null,
        })
        .eq("id", applicationId)
        .select(
          "id, applicant_name, email, year_group, interests, previous_experience, motivation, status, club_role, submitted_at",
        )
        .single();
      if (updateError) throw updateError;
      setApplications((current) =>
        current.map((application) =>
          application.id === applicationId
            ? (data as Application)
            : application,
        ),
      );
      setEditingApplication(null);
      setEditForm(null);
    } catch (updateError: unknown) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Unable to update application details.",
      );
    } finally {
      setSavingEdit(false);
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
      : filter === "open"
        ? applications.filter(
            (application) =>
              application.status === "pending" ||
              application.status === "reviewing",
          )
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
      {notice && <div className="success-note" role="status">{notice}</div>}
      <div className="admin-toolbar">
        <label>
          Show
          <select
            value={filter}
            onChange={(event) => setFilter(applicationFilter(event.target.value))}
          >
            <option value="open">Open applications</option>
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
            const decisionStatus =
              application.status === "accepted" ||
              application.status === "rejected"
                ? application.status
                : null;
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
                <label className="application-role-select">
                  Club role (not website access)
                  <select
                    value={application.club_role ?? ""}
                    disabled={savingRoleId === application.id}
                    onChange={(event) =>
                      void changeClubRole(
                        application.id,
                        event.target.value || null,
                      )
                    }
                  >
                    <option value="">Choose a role</option>
                    {clubRoles.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </label>
                {editingApplication === application.id && editForm ? (
                  <form
                    className="application-edit-form"
                    onSubmit={(event) =>
                      void saveApplicationEdit(event, application.id)
                    }
                  >
                    <label>
                      Applicant name
                      <input
                        value={editForm.applicant_name}
                        onChange={(event) =>
                          setEditForm({
                            ...editForm,
                            applicant_name: event.target.value,
                          })
                        }
                        required
                      />
                    </label>
                    <label>
                      Email
                      <input
                        type="email"
                        value={editForm.email}
                        onChange={(event) =>
                          setEditForm({ ...editForm, email: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label>
                      Year group
                      <input
                        value={editForm.year_group}
                        onChange={(event) =>
                          setEditForm({
                            ...editForm,
                            year_group: event.target.value,
                          })
                        }
                        required
                      />
                    </label>
                    <label>
                      Interests
                      <textarea
                        rows={2}
                        value={editForm.interests}
                        onChange={(event) =>
                          setEditForm({
                            ...editForm,
                            interests: event.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      Previous experience
                      <textarea
                        rows={2}
                        value={editForm.previous_experience}
                        onChange={(event) =>
                          setEditForm({
                            ...editForm,
                            previous_experience: event.target.value,
                          })
                        }
                      />
                    </label>
                    <label>
                      Why they want to join
                      <textarea
                        rows={3}
                        value={editForm.motivation}
                        onChange={(event) =>
                          setEditForm({
                            ...editForm,
                            motivation: event.target.value,
                          })
                        }
                      />
                    </label>
                    <div className="admin-record-actions">
                      <button
                        className="button primary compact-button"
                        type="submit"
                        disabled={savingEdit}
                      >
                        <Save size={15} />
                        {savingEdit ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        className="button secondary compact-button"
                        type="button"
                        disabled={savingEdit}
                        onClick={() => {
                          setEditingApplication(null);
                          setEditForm(null);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="admin-record-copy">
                      <p><b>Interests</b>{application.interests || "Not provided"}</p>
                      <p><b>Experience</b>{application.previous_experience || "Not provided"}</p>
                      <p><b>Why they want to join</b>{application.motivation || "Not provided"}</p>
                    </div>
                    <div className="admin-record-actions">
                      {application.status !== "rejected" && (
                        <>
                          {application.status !== "reviewing" && (
                            <button
                              className="button secondary compact-button"
                              onClick={() =>
                                changeStatus(application.id, "reviewing")
                              }
                            >
                              <Clock3 size={15} /> Mark reviewing
                            </button>
                          )}
                          {application.status !== "accepted" && (
                            <button
                              className="button primary compact-button"
                              onClick={() =>
                                changeStatus(application.id, "accepted")
                              }
                            >
                              <Check size={15} /> Accept
                            </button>
                          )}
                          <button
                            className="button secondary compact-button"
                            onClick={() =>
                              changeStatus(application.id, "rejected")
                            }
                          >
                            <X size={15} /> Decline
                          </button>
                        </>
                      )}
                      <button
                        className="button secondary compact-button"
                        type="button"
                        onClick={() => startEditing(application)}
                      >
                        <Pencil size={15} /> Edit details
                      </button>
                      {canManageNotes && (
                        <button
                          className="button secondary compact-button"
                          type="button"
                          aria-expanded={expanded}
                          onClick={() =>
                            setOpenApplication(expanded ? null : application.id)
                          }
                        >
                          <MessageSquare size={15} /> Notes
                          <ChevronDown size={15} />
                        </button>
                      )}
                      {decisionStatus && (
                        <button
                          className="button secondary compact-button"
                          type="button"
                          disabled={sendingEmailId === application.id}
                          onClick={() =>
                            void sendDecisionEmail(
                              application.id,
                              decisionStatus,
                            )
                          }
                        >
                          <Mail size={15} />
                          {sendingEmailId === application.id
                            ? "Sending…"
                            : "Resend email"}
                        </button>
                      )}
                    </div>
                  </>
                )}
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
