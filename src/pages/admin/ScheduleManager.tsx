import { FormEvent, useEffect, useState } from "react";
import {
  Archive,
  CalendarDays,
  Copy,
  Plus,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type ScheduleStatus =
  | "draft"
  | "pending_approval"
  | "published"
  | "rejected"
  | "archived";
type EntryStatus = "upcoming" | "completed";

interface Schedule {
  id: string;
  name: string;
  description: string | null;
  academic_year: string | null;
  starts_on: string | null;
  ends_on: string | null;
  status: ScheduleStatus;
}

interface ScheduleEntry {
  id: string;
  schedule_id: string;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  status: EntryStatus;
  sort_order: number;
}

interface ScheduleForm {
  name: string;
  description: string;
  academic_year: string;
  starts_on: string;
  ends_on: string;
}

interface EntryForm {
  title: string;
  description: string;
  event_date: string;
  start_time: string;
  end_time: string;
  status: EntryStatus;
}

const emptySchedule: ScheduleForm = {
  name: "",
  description: "",
  academic_year: "",
  starts_on: "",
  ends_on: "",
};

const newEntry: EntryForm = {
  title: "",
  description: "",
  event_date: new Date().toISOString().slice(0, 10),
  start_time: "",
  end_time: "",
  status: "upcoming",
};

interface ScheduleManagerProps {
  userId: string;
}

export function ScheduleManager({ userId }: ScheduleManagerProps) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [scheduleForm, setScheduleForm] = useState<ScheduleForm>(emptySchedule);
  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [entryForm, setEntryForm] = useState<EntryForm>(newEntry);
  const [editingEntryId, setEditingEntryId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedSchedule = schedules.find((schedule) => schedule.id === selectedId);

  async function loadSchedules() {
    if (!supabase) {
      setLoading(false);
      setError("Supabase is not configured.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: loadError } = await supabase
        .from("schedules")
        .select("id, name, description, academic_year, starts_on, ends_on, status")
        .order("created_at", { ascending: false });
      if (loadError) throw loadError;
      const nextSchedules = (data ?? []) as Schedule[];
      setSchedules(nextSchedules);
      setSelectedId((current) =>
        nextSchedules.some((schedule) => schedule.id === current)
          ? current
          : nextSchedules[0]?.id ?? "",
      );
      setError("");
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load schedules.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSchedules();
  }, []);

  useEffect(() => {
    if (!selectedSchedule) {
      setScheduleForm(emptySchedule);
      setEntries([]);
      return;
    }

    setScheduleForm({
      name: selectedSchedule.name,
      description: selectedSchedule.description ?? "",
      academic_year: selectedSchedule.academic_year ?? "",
      starts_on: selectedSchedule.starts_on ?? "",
      ends_on: selectedSchedule.ends_on ?? "",
    });

    if (!supabase) return;
    let active = true;
    void (async () => {
      try {
        const { data, error: entriesError } = await supabase
          .from("schedule_entries")
          .select(
            "id, schedule_id, title, description, event_date, start_time, end_time, status, sort_order",
          )
          .eq("schedule_id", selectedSchedule.id)
          .order("sort_order", { ascending: true })
          .order("event_date", { ascending: true });
        if (!active) return;
        if (entriesError) throw entriesError;
        setEntries((data ?? []) as ScheduleEntry[]);
        setError("");
      } catch (entriesError: unknown) {
        if (active) {
          setError(
            entriesError instanceof Error
              ? entriesError.message
              : "Unable to load sessions.",
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [selectedSchedule]);

  function startNewSchedule() {
    setSelectedId("");
    setScheduleForm(emptySchedule);
    setEntries([]);
    setEntryForm(newEntry);
    setEditingEntryId("");
    setError("");
    setNotice("");
  }

  async function saveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSaving(true);
    setError("");
    setNotice("");
    const values = {
      name: scheduleForm.name.trim(),
      description: scheduleForm.description.trim() || null,
      academic_year: scheduleForm.academic_year.trim() || null,
      starts_on: scheduleForm.starts_on || null,
      ends_on: scheduleForm.ends_on || null,
    };

    try {
      if (selectedSchedule) {
        if (selectedSchedule.status !== "draft") {
          throw new Error("Published schedules are locked. Make a draft copy to edit.");
        }
        const { data, error: updateError } = await supabase
          .from("schedules")
          .update(values)
          .eq("id", selectedSchedule.id)
          .select("id, name, description, academic_year, starts_on, ends_on, status")
          .single();
        if (updateError) throw updateError;
        const updated = data as Schedule;
        setSchedules((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
      } else {
        const { data, error: insertError } = await supabase
          .from("schedules")
          .insert({ ...values, status: "draft", owner_id: userId })
          .select("id, name, description, academic_year, starts_on, ends_on, status")
          .single();
        if (insertError) throw insertError;
        const created = data as Schedule;
        setSchedules((current) => [created, ...current]);
        setSelectedId(created.id);
      }
      setNotice("Schedule draft saved.");
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error ? saveError.message : "Unable to save schedule.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function duplicateAsDraft() {
    if (!supabase || !selectedSchedule) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data, error: insertError } = await supabase
        .from("schedules")
        .insert({
          name: selectedSchedule.name,
          description: selectedSchedule.description,
          academic_year: selectedSchedule.academic_year,
          starts_on: selectedSchedule.starts_on,
          ends_on: selectedSchedule.ends_on,
          status: "draft",
          owner_id: userId,
        })
        .select("id, name, description, academic_year, starts_on, ends_on, status")
        .single();
      if (insertError) throw insertError;

      const copy = data as Schedule;
      if (entries.length) {
        const { error: copyError } = await supabase.from("schedule_entries").insert(
          entries.map((entry) => ({
            schedule_id: copy.id,
            title: entry.title,
            description: entry.description,
            event_date: entry.event_date,
            start_time: entry.start_time,
            end_time: entry.end_time,
            status: entry.status,
            sort_order: entry.sort_order,
          })),
        );
        if (copyError) throw copyError;
      }
      setSchedules((current) => [copy, ...current]);
      setSelectedId(copy.id);
      setNotice("Draft copy created. Changes won’t appear publicly until published.");
    } catch (copyError: unknown) {
      setError(
        copyError instanceof Error
          ? copyError.message
          : "Unable to create a draft copy.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !selectedSchedule) return;
    if (selectedSchedule.status !== "draft") {
      setError("Make a draft copy before editing a published schedule.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    const values = {
      schedule_id: selectedSchedule.id,
      title: entryForm.title.trim(),
      description: entryForm.description.trim() || null,
      event_date: entryForm.event_date,
      start_time: entryForm.start_time || null,
      end_time: entryForm.end_time || null,
      status: entryForm.status,
      sort_order: editingEntryId
        ? entries.find((entry) => entry.id === editingEntryId)?.sort_order ?? entries.length
        : entries.length,
    };

    try {
      const query = editingEntryId
        ? supabase
            .from("schedule_entries")
            .update(values)
            .eq("id", editingEntryId)
        : supabase.from("schedule_entries").insert(values);
      const { data, error: saveError } = await query
        .select(
          "id, schedule_id, title, description, event_date, start_time, end_time, status, sort_order",
        )
        .single();
      if (saveError) throw saveError;
      const saved = data as ScheduleEntry;
      setEntries((current) =>
        editingEntryId
          ? current.map((entry) => (entry.id === saved.id ? saved : entry))
          : [...current, saved].sort(
              (a, b) =>
                a.sort_order - b.sort_order ||
                a.event_date.localeCompare(b.event_date),
            ),
      );
      setEntryForm(newEntry);
      setEditingEntryId("");
      setNotice(editingEntryId ? "Session updated." : "Session added to draft.");
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error ? saveError.message : "Unable to save session.",
      );
    } finally {
      setSaving(false);
    }
  }

  function editEntry(entry: ScheduleEntry) {
    setEditingEntryId(entry.id);
    setEntryForm({
      title: entry.title,
      description: entry.description ?? "",
      event_date: entry.event_date,
      start_time: entry.start_time ?? "",
      end_time: entry.end_time ?? "",
      status: entry.status,
    });
    setError("");
    setNotice("");
  }

  async function deleteEntry(entry: ScheduleEntry) {
    if (!supabase) return;
    setError("");
    try {
      const { error: deleteError } = await supabase
        .from("schedule_entries")
        .delete()
        .eq("id", entry.id);
      if (deleteError) throw deleteError;
      setEntries((current) => current.filter((item) => item.id !== entry.id));
    } catch (deleteError: unknown) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete session.",
      );
    }
  }

  async function publishSchedule() {
    if (!supabase || !selectedSchedule) return;
    if (selectedSchedule.status !== "draft") {
      setError("Only a draft schedule can be published.");
      return;
    }
    if (entries.length === 0) {
      setError("Add at least one session before publishing.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data, error: publishError } = await supabase
        .from("schedules")
        .update({ status: "published", updated_at: new Date().toISOString() })
        .eq("id", selectedSchedule.id)
        .select("id, name, description, academic_year, starts_on, ends_on, status")
        .single();
      if (publishError) throw publishError;

      const published = data as Schedule;
      const previousVersions = schedules.filter(
        (item) =>
          item.id !== published.id &&
          item.status === "published" &&
          item.name === published.name &&
          item.academic_year === published.academic_year,
      );
      setSchedules((current) =>
        current.map((item) =>
          item.id === published.id ? published : item,
        ),
      );

      if (previousVersions.length) {
        const { error: archiveError } = await supabase
          .from("schedules")
          .update({ status: "archived", updated_at: new Date().toISOString() })
          .in(
            "id",
            previousVersions.map((schedule) => schedule.id),
          );
        if (archiveError) {
          setError(
            `Schedule published, but previous versions could not be archived: ${archiveError.message}`,
          );
          setNotice("The new schedule is live.");
          return;
        }
        setSchedules((current) =>
          current.map((item) =>
            previousVersions.some((previous) => previous.id === item.id)
              ? { ...item, status: "archived" }
              : item,
          ),
        );
      }

      setNotice("Schedule is now published on the website.");
    } catch (publishError: unknown) {
      setError(
        publishError instanceof Error
          ? publishError.message
          : "Unable to publish schedule.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function archiveSchedule() {
    if (!supabase || !selectedSchedule) return;
    setSaving(true);
    setError("");
    try {
      const { error: archiveError } = await supabase
        .from("schedules")
        .update({ status: "archived", updated_at: new Date().toISOString() })
        .eq("id", selectedSchedule.id);
      if (archiveError) throw archiveError;
      setSchedules((current) =>
        current.map((item) =>
          item.id === selectedSchedule.id ? { ...item, status: "archived" } : item,
        ),
      );
      setNotice("Schedule archived and removed from the public site.");
    } catch (archiveError: unknown) {
      setError(
        archiveError instanceof Error
          ? archiveError.message
          : "Unable to archive schedule.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="admin-loading" role="status">Loading schedules…</p>;
  }

  return (
    <div className="admin-panel-stack">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">PROGRAMME BUILDER</span>
          <h2>Schedules</h2>
          <p>Draft sessions, arrange the programme, and publish when you’re ready.</p>
        </div>
        <button className="button primary" onClick={startNewSchedule}>
          <Plus size={16} /> New schedule
        </button>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status">{notice}</div>}
      <div className="schedule-admin-layout">
        <div className="cms-card schedule-picker">
          <h3>Your schedules</h3>
          {schedules.length === 0 ? (
            <p>No schedules yet. Create your first draft.</p>
          ) : (
            schedules.map((schedule) => (
              <button
                key={schedule.id}
                className={`schedule-picker-item ${selectedId === schedule.id ? "active" : ""}`}
                onClick={() => {
                  setSelectedId(schedule.id);
                  setEditingEntryId("");
                  setEntryForm(newEntry);
                }}
              >
                <CalendarDays size={16} />
                <span>{schedule.name}<small>{schedule.academic_year || "No academic year"}</small></span>
                <b className={`admin-status ${schedule.status}`}>{schedule.status.replace("_", " ")}</b>
              </button>
            ))
          )}
        </div>

        <div className="admin-panel-stack">
          <form className="cms-card" onSubmit={saveSchedule}>
            <div className="cms-card-heading">
              <div>
                <h3>{selectedSchedule ? scheduleForm.name || "Schedule details" : "New schedule"}</h3>
                <span className={`admin-status ${selectedSchedule?.status ?? "draft"}`}>
                  {selectedSchedule?.status ?? "draft"}
                </span>
              </div>
              {selectedSchedule?.status === "published" && (
                <button
                  type="button"
                  className="button secondary compact-button"
                  onClick={duplicateAsDraft}
                  disabled={saving}
                >
                  <Copy size={15} /> Make a draft copy
                </button>
              )}
            </div>
            <div className="cms-field-grid">
              <label>
                Schedule name
                <input
                  required
                  value={scheduleForm.name}
                  disabled={Boolean(selectedSchedule && selectedSchedule.status !== "draft")}
                  onChange={(event) =>
                    setScheduleForm((current) => ({ ...current, name: event.target.value }))
                  }
                />
              </label>
              <label>
                Academic year
                <input
                  placeholder="2026–27"
                  value={scheduleForm.academic_year}
                  disabled={Boolean(selectedSchedule && selectedSchedule.status !== "draft")}
                  onChange={(event) =>
                    setScheduleForm((current) => ({
                      ...current,
                      academic_year: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Starts
                <input
                  type="date"
                  value={scheduleForm.starts_on}
                  disabled={Boolean(selectedSchedule && selectedSchedule.status !== "draft")}
                  onChange={(event) =>
                    setScheduleForm((current) => ({
                      ...current,
                      starts_on: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Ends
                <input
                  type="date"
                  value={scheduleForm.ends_on}
                  disabled={Boolean(selectedSchedule && selectedSchedule.status !== "draft")}
                  onChange={(event) =>
                    setScheduleForm((current) => ({
                      ...current,
                      ends_on: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="cms-field-wide">
                Description
                <textarea
                  rows={3}
                  value={scheduleForm.description}
                  disabled={Boolean(selectedSchedule && selectedSchedule.status !== "draft")}
                  onChange={(event) =>
                    setScheduleForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            {(!selectedSchedule || selectedSchedule.status === "draft") && (
              <button className="button secondary" disabled={saving}>
                <Save size={16} /> {saving ? "Saving…" : "Save draft"}
              </button>
            )}
          </form>

          {selectedSchedule?.status === "draft" && (
            <div className="cms-card">
              <h3>{editingEntryId ? "Edit session" : "Add a session"}</h3>
              <form className="cms-field-grid" onSubmit={saveEntry}>
                <label>
                  Session title
                  <input
                    required
                    value={entryForm.title}
                    onChange={(event) =>
                      setEntryForm((current) => ({ ...current, title: event.target.value }))
                    }
                  />
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    required
                    value={entryForm.event_date}
                    onChange={(event) =>
                      setEntryForm((current) => ({
                        ...current,
                        event_date: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Start time
                  <input
                    type="time"
                    value={entryForm.start_time}
                    onChange={(event) =>
                      setEntryForm((current) => ({
                        ...current,
                        start_time: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  End time
                  <input
                    type="time"
                    value={entryForm.end_time}
                    onChange={(event) =>
                      setEntryForm((current) => ({
                        ...current,
                        end_time: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Status
                  <select
                    value={entryForm.status}
                    onChange={(event) =>
                      setEntryForm((current) => ({
                        ...current,
                        status: event.target.value === "completed" ? "completed" : "upcoming",
                      }))
                    }
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>
                <label className="cms-field-wide">
                  Description
                  <textarea
                    rows={3}
                    value={entryForm.description}
                    onChange={(event) =>
                      setEntryForm((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                  />
                </label>
                <div className="cms-actions">
                  <button className="button primary" disabled={saving}>
                    <Save size={16} /> {saving ? "Saving…" : editingEntryId ? "Update session" : "Add session"}
                  </button>
                  {editingEntryId && (
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => {
                        setEditingEntryId("");
                        setEntryForm(newEntry);
                      }}
                    >
                      Cancel edit
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          <div className="cms-card">
            <div className="cms-card-heading">
              <div>
                <h3>Sessions</h3>
                <p>{entries.length} sessions in this schedule</p>
              </div>
              {selectedSchedule?.status === "draft" && entries.length > 0 && (
                <button
                  className="button primary compact-button"
                  onClick={publishSchedule}
                  disabled={saving}
                >
                  <Send size={15} /> Publish schedule
                </button>
              )}
              {selectedSchedule?.status === "published" && (
                <button
                  className="button secondary compact-button"
                  onClick={archiveSchedule}
                  disabled={saving}
                >
                  <Archive size={15} /> Archive
                </button>
              )}
            </div>
            {!selectedSchedule ? (
              <p>Save a schedule to start adding sessions.</p>
            ) : entries.length === 0 ? (
              <p>No sessions yet.</p>
            ) : (
              <div className="admin-record-list">
                {entries.map((entry) => (
                  <article className="schedule-entry-row" key={entry.id}>
                    <div>
                      <b>{entry.title}</b>
                      <span>{entry.event_date} · {entry.status}</span>
                      {entry.description && <p>{entry.description}</p>}
                    </div>
                    {selectedSchedule.status === "draft" && (
                      <div className="admin-record-actions">
                        <button
                          className="button secondary compact-button"
                          onClick={() => editEntry(entry)}
                        >
                          Edit
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Delete ${entry.title}`}
                          onClick={() => deleteEntry(entry)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
