import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Save,
  Send,
} from "lucide-react";
import {
  defaultHomeContent,
  normalizeHomeContent,
} from "../../data/homeContent";
import type { HomeContent, HomeSectionId } from "../../data/homeContent";
import { supabase } from "../../lib/supabase";

const sectionLabels: Record<HomeSectionId, string> = {
  programme: "Programme preview",
  stats: "Community stats",
  projects: "Project gallery",
  cta: "Join the club callout",
};

export function HomeContentEditor() {
  const [content, setContent] = useState(defaultHomeContent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draggedSection, setDraggedSection] = useState<HomeSectionId | null>(
    null,
  );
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
            .eq("id", "home-draft")
            .maybeSingle(),
          supabase
            .from("homepage_content")
            .select("content")
            .eq("id", "home")
            .maybeSingle(),
        ]);
        if (!active) return;
        if (draftResult.error) throw draftResult.error;
        if (publishedResult.error) throw publishedResult.error;
        const saved = draftResult.data?.content ?? publishedResult.data?.content;
        if (saved) setContent(normalizeHomeContent(saved));
      } catch (loadError: unknown) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load homepage content.",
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

  function edit(update: (current: HomeContent) => HomeContent) {
    setContent(update);
    setDirty(true);
    setError("");
    setNotice("");
  }

  function updateHero(
    field: keyof HomeContent["hero"],
    value: string,
  ) {
    edit((current) => ({
      ...current,
      hero: { ...current.hero, [field]: value },
    }));
  }

  function updateSection(
    section: "programme" | "projects" | "cta",
    field: string,
    value: string,
  ) {
    edit((current) => ({
      ...current,
      [section]: { ...current[section], [field]: value },
    }));
  }

  function moveSection(section: HomeSectionId, targetIndex: number) {
    edit((current) => {
      const currentIndex = current.sectionOrder.indexOf(section);
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= current.sectionOrder.length) {
        return current;
      }
      const next = [...current.sectionOrder];
      next.splice(currentIndex, 1);
      next.splice(targetIndex, 0, section);
      return { ...current, sectionOrder: next };
    });
  }

  async function writeContent(id: "home-draft" | "home", status: "draft" | "published") {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { error: saveError } = await supabase
      .from("homepage_content")
      .upsert(
        {
          id,
          content,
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
      await writeContent("home-draft", "draft");
      setDirty(false);
      setNotice("Draft saved. The public homepage has not changed yet.");
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error ? saveError.message : "Unable to save draft.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await writeContent("home-draft", "draft");
      await writeContent("home", "published");
      setDirty(false);
      setNotice("Homepage changes are live.");
    } catch (publishError: unknown) {
      setError(
        publishError instanceof Error
          ? publishError.message
          : "Unable to publish homepage changes.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="admin-loading" role="status">Loading homepage content…</p>;
  }

  return (
    <div className="admin-panel-stack">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">SITE EDITOR</span>
          <h2>Homepage</h2>
          <p>Edit the front page copy and arrange its sections. Save a draft or publish when ready.</p>
        </div>
        <span className={`save-state ${dirty ? "unsaved" : ""}`}>
          {dirty ? "Unsaved changes" : "All changes saved"}
        </span>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status">{notice}</div>}

      <div className="cms-card">
        <h3>Hero</h3>
        <div className="cms-field-grid">
          <label>
            Eyebrow
            <input
              value={content.hero.eyebrow}
              onChange={(event) => updateHero("eyebrow", event.target.value)}
            />
          </label>
          <label>
            Main heading
            <input
              value={content.hero.heading}
              onChange={(event) => updateHero("heading", event.target.value)}
            />
          </label>
          <label>
            Highlighted heading
            <input
              value={content.hero.emphasis}
              onChange={(event) => updateHero("emphasis", event.target.value)}
            />
          </label>
          <label>
            Description
            <textarea
              rows={3}
              value={content.hero.description}
              onChange={(event) => updateHero("description", event.target.value)}
            />
          </label>
          <label>
            Primary button
            <input
              value={content.hero.primaryAction}
              onChange={(event) => updateHero("primaryAction", event.target.value)}
            />
          </label>
          <label>
            Secondary button
            <input
              value={content.hero.secondaryAction}
              onChange={(event) => updateHero("secondaryAction", event.target.value)}
            />
          </label>
        </div>
      </div>

      <div className="cms-card">
        <h3>Moving sections</h3>
        <p>Drag sections into a new position, or use the arrow buttons.</p>
        <div className="section-order-list">
          {content.sectionOrder.map((section, index) => (
            <div
              className={`section-order-item ${draggedSection === section ? "dragging" : ""}`}
              key={section}
              draggable
              onDragStart={() => setDraggedSection(section)}
              onDragEnd={() => setDraggedSection(null)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (draggedSection) moveSection(draggedSection, index);
                setDraggedSection(null);
              }}
            >
              <GripVertical aria-hidden="true" />
              <span>{sectionLabels[section]}</span>
              <div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Move ${sectionLabels[section]} up`}
                  disabled={index === 0}
                  onClick={() => moveSection(section, index - 1)}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Move ${sectionLabels[section]} down`}
                  disabled={index === content.sectionOrder.length - 1}
                  onClick={() => moveSection(section, index + 1)}
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="cms-card">
        <h3>Community ticker</h3>
        <div className="cms-field-grid">
          {content.ticker.map((value, index) => (
            <label key={index}>
              Value {index + 1}
              <input
                value={value}
                onChange={(event) =>
                  edit((current) => {
                    const ticker = [...current.ticker];
                    ticker[index] = event.target.value;
                    return { ...current, ticker };
                  })
                }
              />
            </label>
          ))}
        </div>
      </div>

      <div className="cms-card">
        <h3>Community stats</h3>
        <div className="cms-field-grid">
          {content.stats.map((stat, index) => (
            <div className="cms-stat-fields" key={index}>
              <label>
                Number or highlight
                <input
                  value={stat.value}
                  onChange={(event) =>
                    edit((current) => {
                      const stats = [...current.stats];
                      stats[index] = { ...stats[index], value: event.target.value };
                      return { ...current, stats };
                    })
                  }
                />
              </label>
              <label>
                Caption
                <input
                  value={stat.label}
                  onChange={(event) =>
                    edit((current) => {
                      const stats = [...current.stats];
                      stats[index] = { ...stats[index], label: event.target.value };
                      return { ...current, stats };
                    })
                  }
                />
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="cms-card">
        <h3>Section copy</h3>
        <div className="cms-field-grid">
          <label>
            Programme label
            <input
              value={content.programme.kicker}
              onChange={(event) =>
                updateSection("programme", "kicker", event.target.value)
              }
            />
          </label>
          <label>
            Programme heading
            <input
              value={content.programme.title}
              onChange={(event) =>
                updateSection("programme", "title", event.target.value)
              }
            />
          </label>
          <label>
            Programme link
            <input
              value={content.programme.linkLabel}
              onChange={(event) =>
                updateSection("programme", "linkLabel", event.target.value)
              }
            />
          </label>
          <label>
            Projects label
            <input
              value={content.projects.kicker}
              onChange={(event) =>
                updateSection("projects", "kicker", event.target.value)
              }
            />
          </label>
          <label>
            Projects heading
            <input
              value={content.projects.title}
              onChange={(event) =>
                updateSection("projects", "title", event.target.value)
              }
            />
          </label>
          <label>
            Projects link
            <input
              value={content.projects.linkLabel}
              onChange={(event) =>
                updateSection("projects", "linkLabel", event.target.value)
              }
            />
          </label>
          <label>
            Callout label
            <input
              value={content.cta.kicker}
              onChange={(event) =>
                updateSection("cta", "kicker", event.target.value)
              }
            />
          </label>
          <label>
            Callout heading
            <input
              value={content.cta.title}
              onChange={(event) => updateSection("cta", "title", event.target.value)}
            />
          </label>
          <label>
            Callout description
            <textarea
              rows={3}
              value={content.cta.description}
              onChange={(event) =>
                updateSection("cta", "description", event.target.value)
              }
            />
          </label>
          <label>
            Callout button
            <input
              value={content.cta.buttonLabel}
              onChange={(event) =>
                updateSection("cta", "buttonLabel", event.target.value)
              }
            />
          </label>
        </div>
      </div>

      <div className="cms-actions">
        <button className="button secondary" onClick={saveDraft} disabled={saving}>
          <Save size={16} /> {saving ? "Saving…" : "Save draft"}
        </button>
        <button className="button primary" onClick={publish} disabled={saving}>
          <Send size={16} /> {saving ? "Publishing…" : "Publish changes"}
        </button>
      </div>
    </div>
  );
}
