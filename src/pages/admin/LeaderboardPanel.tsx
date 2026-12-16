import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Save, Send, Trash2 } from "lucide-react";
import {
  defaultLeaderboard,
  normalizeLeaderboard,
  type LeaderboardEntry,
} from "../../data/leaderboard";
import { supabase } from "../../lib/supabase";

export function LeaderboardPanel() {
  const [entries, setEntries] = useState(defaultLeaderboard);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setError("Supabase is not configured for this deployment.");
      return;
    }

    let active = true;
    void (async () => {
      try {
        const [draftResult, publishedResult] = await Promise.all([
          supabase
            .from("homepage_content")
            .select("content")
            .eq("id", "leaderboard-draft")
            .maybeSingle(),
          supabase
            .from("homepage_content")
            .select("content")
            .eq("id", "leaderboard")
            .maybeSingle(),
        ]);
        if (draftResult.error) throw draftResult.error;
        if (publishedResult.error) throw publishedResult.error;
        if (active) {
          const saved =
            draftResult.data?.content ?? publishedResult.data?.content;
          if (saved) setEntries(normalizeLeaderboard(saved));
        }
      } catch (loadError: unknown) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load leaderboard entries.",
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

  function edit(update: (current: LeaderboardEntry[]) => LeaderboardEntry[]) {
    setEntries(update);
    setDirty(true);
    setError("");
    setNotice("");
  }

  function updateEntry(
    index: number,
    field: keyof LeaderboardEntry,
    value: string,
  ) {
    edit((current) =>
      current.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, [field]: value } : entry,
      ),
    );
  }

  function moveEntry(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= entries.length) return;
    edit((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function writeEntries(id: "leaderboard-draft" | "leaderboard", status: "draft" | "published") {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { error: saveError } = await supabase
      .from("homepage_content")
      .upsert(
        {
          id,
          content: { entries },
          status,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
    if (saveError) throw saveError;
  }

  async function saveDraft() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await writeEntries("leaderboard-draft", "draft");
      setDirty(false);
      setNotice("Draft saved. The public leaderboard has not changed yet.");
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error ? saveError.message : "Unable to save draft.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    if (entries.some((entry) => !entry.name.trim())) {
      setError("Every leaderboard entry needs a member name.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      await writeEntries("leaderboard-draft", "draft");
      await writeEntries("leaderboard", "published");
      setDirty(false);
      setNotice("Leaderboard changes are live.");
    } catch (publishError: unknown) {
      setError(
        publishError instanceof Error
          ? publishError.message
          : "Unable to publish leaderboard changes.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="admin-loading" role="status">Loading leaderboard…</p>;
  }

  return (
    <div className="admin-panel-stack">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">SITE EDITOR</span>
          <h2>Leaderboard</h2>
          <p>
            Edit member rankings, then save a draft or publish them to the
            public page. Set up personal tracking with the{" "}
            <a
              href="https://hackatime.hackclub.com/docs/editors/vs-code"
              target="_blank"
              rel="noreferrer"
            >
              Hackatime VS Code guide
            </a>
            ; it does not automatically sync this leaderboard.
          </p>
        </div>
        <span className={`save-state ${dirty ? "unsaved" : ""}`}>
          {dirty ? "Unsaved changes" : "All changes saved"}
        </span>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status">{notice}</div>}

      <div className="cms-card leaderboard-editor">
        <div className="admin-section-heading">
          <div>
            <h3>Ranked members</h3>
            <p>Move members to change their public rank.</p>
          </div>
          <button
            className="button secondary compact-button"
            type="button"
            onClick={() =>
              edit((current) => [
                ...current,
                { name: "", hours: "0h", projects: "0" },
              ])
            }
          >
            <Plus size={16} /> Add member
          </button>
        </div>

        {entries.map((entry, index) => (
          <div className="leaderboard-editor-row" key={`entry-${index}`}>
            <strong className="leaderboard-editor-rank">{index + 1}</strong>
            <label>
              Member
              <input
                value={entry.name}
                onChange={(event) =>
                  updateEntry(index, "name", event.target.value)
                }
                placeholder="Member name"
              />
            </label>
            <label>
              Hours
              <input
                value={entry.hours}
                onChange={(event) =>
                  updateEntry(index, "hours", event.target.value)
                }
                placeholder="0h"
              />
            </label>
            <label>
              Projects
              <input
                value={entry.projects}
                onChange={(event) =>
                  updateEntry(index, "projects", event.target.value)
                }
                placeholder="0"
              />
            </label>
            <div className="leaderboard-editor-actions">
              <button
                type="button"
                className="icon-button"
                aria-label={`Move ${entry.name || `member ${index + 1}`} up`}
                disabled={index === 0}
                onClick={() => moveEntry(index, -1)}
              >
                <ArrowUp size={16} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Move ${entry.name || `member ${index + 1}`} down`}
                disabled={index === entries.length - 1}
                onClick={() => moveEntry(index, 1)}
              >
                <ArrowDown size={16} />
              </button>
              <button
                type="button"
                className="icon-button danger"
                aria-label={`Remove ${entry.name || `member ${index + 1}`}`}
                onClick={() =>
                  edit((current) =>
                    current.filter((_, entryIndex) => entryIndex !== index),
                  )
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="cms-actions">
        <button
          className="button secondary"
          type="button"
          disabled={saving}
          onClick={() => void saveDraft()}
        >
          <Save size={16} /> Save draft
        </button>
        <button
          className="button primary"
          type="button"
          disabled={saving}
          onClick={() => void publish()}
        >
          <Send size={16} /> {saving ? "Publishing…" : "Publish"}
        </button>
      </div>
    </div>
  );
}
