import { Fragment, useEffect, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import {
  ArrowDown,
  ArrowRight,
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
import { mascotImage, shortLogoImage } from "../../data/community";
import {
  usePublishedProjects,
  usePublishedSchedule,
} from "../../lib/publicContent";
import { supabase } from "../../lib/supabase";

type DraggedSection = HomeSectionId | null;
type EditorViewport = "desktop" | "mobile";

interface InlineTextProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  multiline?: boolean;
}

function InlineText({
  label,
  value,
  onChange,
  className = "",
  multiline = false,
}: InlineTextProps) {
  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => onChange(event.currentTarget.value);

  if (multiline) {
    return (
      <textarea
        aria-label={label}
        className={`site-editor-inline ${className}`}
        rows={2}
        value={value}
        onChange={handleChange}
      />
    );
  }

  return (
    <input
      aria-label={label}
      className={`site-editor-inline ${className}`}
      style={{ width: `${Math.min(Math.max(value.length + 1, 3), 38)}ch` }}
      value={value}
      onChange={handleChange}
    />
  );
}

const sectionLabels: Record<HomeSectionId, string> = {
  hero: "Hero banner",
  ticker: "Values ticker",
  programme: "Programme preview",
  stats: "Community stats",
  projects: "Project gallery",
  cta: "Join the club banner",
};

export function HomeContentEditor() {
  const [content, setContent] = useState(defaultHomeContent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draggedSection, setDraggedSection] = useState<DraggedSection>(null);
  const [viewport, setViewport] = useState<EditorViewport>("desktop");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const schedule = usePublishedSchedule();
  const projects = usePublishedProjects();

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

  function updateHero(field: keyof HomeContent["hero"], value: string) {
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
      if (
        currentIndex < 0 ||
        targetIndex < 0 ||
        targetIndex >= current.sectionOrder.length
      ) {
        return current;
      }
      const next = [...current.sectionOrder];
      next.splice(currentIndex, 1);
      next.splice(targetIndex, 0, section);
      return { ...current, sectionOrder: next };
    });
  }

  async function writeContent(
    id: "home-draft" | "home",
    status: "draft" | "published",
  ) {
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
      setNotice("Draft saved. The live website is unchanged.");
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
      setNotice("Your changes are now live on the website.");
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

  function renderEditorSection(section: HomeSectionId, index: number) {
    const controls = (
      <div className="site-editor-block-controls">
        <button
          type="button"
          className="site-editor-drag-handle"
          draggable
          aria-label={`Drag to move ${sectionLabels[section]}`}
          title={`Drag to move ${sectionLabels[section]}`}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", section);
            setDraggedSection(section);
          }}
          onDragEnd={() => setDraggedSection(null)}
        >
          <GripVertical size={17} />
          <span>{sectionLabels[section]}</span>
        </button>
        <button
          type="button"
          className="site-editor-move-button"
          aria-label={`Move ${sectionLabels[section]} up`}
          disabled={index === 0}
          onClick={() => moveSection(section, index - 1)}
        >
          <ArrowUp size={15} />
        </button>
        <button
          type="button"
          className="site-editor-move-button"
          aria-label={`Move ${sectionLabels[section]} down`}
          disabled={index === content.sectionOrder.length - 1}
          onClick={() => moveSection(section, index + 1)}
        >
          <ArrowDown size={15} />
        </button>
      </div>
    );

    let preview: ReactNode;
    switch (section) {
      case "hero":
        preview = (
          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow">
                <span />
                <InlineText
                  label="Hero eyebrow"
                  value={content.hero.eyebrow}
                  onChange={(value) => updateHero("eyebrow", value)}
                />
              </div>
              <h1>
                <InlineText
                  label="Hero heading"
                  value={content.hero.heading}
                  onChange={(value) => updateHero("heading", value)}
                />
                <em>
                  <InlineText
                    label="Hero highlighted heading"
                    value={content.hero.emphasis}
                    onChange={(value) => updateHero("emphasis", value)}
                  />
                </em>
              </h1>
              <InlineText
                label="Hero description"
                className="site-editor-paragraph"
                multiline
                value={content.hero.description}
                onChange={(value) => updateHero("description", value)}
              />
              <div className="button-row">
                <button className="button primary" type="button">
                  <InlineText
                    label="Primary button text"
                    value={content.hero.primaryAction}
                    onChange={(value) => updateHero("primaryAction", value)}
                  />
                  <ArrowRight size={18} />
                </button>
                <button className="button secondary" type="button">
                  <InlineText
                    label="Secondary button text"
                    value={content.hero.secondaryAction}
                    onChange={(value) => updateHero("secondaryAction", value)}
                  />
                </button>
              </div>
            </div>
            <div className="mascot-stage" aria-label="Hack Club Stanmore mascot">
              <div className="pixel-grid" />
              <img src={mascotImage} alt="Hack Club Stanmore mascot" />
              <span className="status-chip">
                <span /> Club is active
              </span>
            </div>
          </section>
        );
        break;
      case "ticker":
        preview = (
          <section className="ticker" aria-label="Community values">
            {content.ticker.map((value, tickerIndex) => (
              <Fragment key={`${value}-${tickerIndex}`}>
                {tickerIndex > 0 && <b>+</b>}
                <InlineText
                  label={`Ticker value ${tickerIndex + 1}`}
                  value={value}
                  onChange={(nextValue) =>
                    edit((current) => {
                      const ticker = [...current.ticker];
                      ticker[tickerIndex] = nextValue;
                      return { ...current, ticker };
                    })
                  }
                />
              </Fragment>
            ))}
          </section>
        );
        break;
      case "programme": {
        const upcoming = schedule.filter((item) => item.status === "upcoming");
        const previewSchedule = upcoming.length
          ? upcoming.slice(0, 3)
          : schedule.slice(0, 3);
        preview = (
          <section className="home-content-section site-editor-page-section">
            <section className="section-heading">
              <div>
                <InlineText
                  label="Programme label"
                  className="kicker"
                  value={content.programme.kicker}
                  onChange={(value) =>
                    updateSection("programme", "kicker", value)
                  }
                />
                <h2>
                  <InlineText
                    label="Programme heading"
                    value={content.programme.title}
                    onChange={(value) =>
                      updateSection("programme", "title", value)
                    }
                  />
                </h2>
              </div>
              <span className="site-editor-preview-link">
                <InlineText
                  label="Programme link text"
                  value={content.programme.linkLabel}
                  onChange={(value) =>
                    updateSection("programme", "linkLabel", value)
                  }
                />{" "}
                <ArrowRight size={16} />
              </span>
            </section>
            <div className="schedule-strip">
              {previewSchedule.map((item) => (
                <article className="programme-card" key={item.title}>
                  <span className="month">{item.month}</span>
                  <div>
                    <p>{item.date}</p>
                    <h3>{item.title}</h3>
                    <span>{item.description}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
        break;
      }
      case "stats":
        preview = (
          <section className="stats home-content-section">
            {content.stats.map((stat, statIndex) => (
              <div key={`${stat.label}-${statIndex}`}>
                <strong>
                  <InlineText
                    label={`Statistic ${statIndex + 1} value`}
                    value={stat.value}
                    onChange={(value) =>
                      edit((current) => {
                        const stats = [...current.stats];
                        stats[statIndex] = { ...stats[statIndex], value };
                        return { ...current, stats };
                      })
                    }
                  />
                </strong>
                <InlineText
                  label={`Statistic ${statIndex + 1} caption`}
                  value={stat.label}
                  onChange={(value) =>
                    edit((current) => {
                      const stats = [...current.stats];
                      stats[statIndex] = { ...stats[statIndex], label: value };
                      return { ...current, stats };
                    })
                  }
                />
              </div>
            ))}
          </section>
        );
        break;
      case "projects":
        preview = (
          <section className="home-content-section">
            <section className="section-heading projects-heading">
              <div>
                <InlineText
                  label="Projects label"
                  className="kicker"
                  value={content.projects.kicker}
                  onChange={(value) => updateSection("projects", "kicker", value)}
                />
                <h2>
                  <InlineText
                    label="Projects heading"
                    value={content.projects.title}
                    onChange={(value) => updateSection("projects", "title", value)}
                  />
                </h2>
              </div>
              <span className="site-editor-preview-link">
                <InlineText
                  label="Projects link text"
                  value={content.projects.linkLabel}
                  onChange={(value) =>
                    updateSection("projects", "linkLabel", value)
                  }
                />{" "}
                <ArrowRight size={16} />
              </span>
            </section>
            <div className="project-grid">
              {projects.slice(0, 3).map((project) => (
                <article className="project-card" key={project.title}>
                  <img src={project.image} alt="" />
                  <div>
                    <span>{project.category}</span>
                    <h3>{project.title}</h3>
                    <p>by {project.creator}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
        break;
      case "cta":
        preview = (
          <section className="cta home-content-section">
            <div>
              <InlineText
                label="Callout label"
                className="kicker"
                value={content.cta.kicker}
                onChange={(value) => updateSection("cta", "kicker", value)}
              />
              <h2>
                <InlineText
                  label="Callout heading"
                  value={content.cta.title}
                  onChange={(value) => updateSection("cta", "title", value)}
                />
              </h2>
            </div>
            <div>
              <InlineText
                label="Callout description"
                className="site-editor-paragraph"
                multiline
                value={content.cta.description}
                onChange={(value) => updateSection("cta", "description", value)}
              />
              <button className="button light" type="button">
                <InlineText
                  label="Callout button text"
                  value={content.cta.buttonLabel}
                  onChange={(value) => updateSection("cta", "buttonLabel", value)}
                />{" "}
                <ArrowRight size={18} />
              </button>
            </div>
          </section>
        );
        break;
    }

    return (
      <div
        key={section}
        className={`site-editor-block ${draggedSection === section ? "dragging" : ""}`}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (draggedSection) moveSection(draggedSection, index);
          setDraggedSection(null);
        }}
      >
        {controls}
        {preview}
      </div>
    );
  }

  if (loading) {
    return (
      <p className="admin-loading" role="status">
        Loading homepage editor…
      </p>
    );
  }

  const orderedPreview: ReactNode[] = [];
  let pageGroup: ReactNode[] = [];
  let pageGroupIndex = 0;
  const flushPageGroup = () => {
    if (pageGroup.length === 0) return;
    orderedPreview.push(
      <div className="page page-wide site-editor-page" key={`page-${pageGroupIndex}`}>
        {pageGroup}
      </div>,
    );
    pageGroup = [];
    pageGroupIndex += 1;
  };
  content.sectionOrder.forEach((section, index) => {
    const block = renderEditorSection(section, index);
    if (section === "hero" || section === "ticker") {
      flushPageGroup();
      orderedPreview.push(block);
    } else {
      pageGroup.push(block);
    }
  });
  flushPageGroup();

  return (
    <div className="admin-panel-stack site-editor">
      <div className="admin-panel-intro site-editor-intro">
        <div>
          <span className="kicker">VISUAL SITE EDITOR</span>
          <h2>Edit your homepage</h2>
          <p>Click text on the page to change it. Drag a section handle to move it.</p>
        </div>
        <span className={`save-state ${dirty ? "unsaved" : ""}`}>
          {dirty ? "Unsaved changes" : "All changes saved"}
        </span>
      </div>

      <div className="site-editor-toolbar">
        <div>
          <b>Page preview</b>
          <span>Changes here are private until you publish.</span>
        </div>
        <div className="site-editor-viewport" aria-label="Preview size">
          <button
            type="button"
            className={viewport === "desktop" ? "active" : ""}
            onClick={() => setViewport("desktop")}
          >
            Desktop
          </button>
          <button
            type="button"
            className={viewport === "mobile" ? "active" : ""}
            onClick={() => setViewport("mobile")}
          >
            Mobile
          </button>
        </div>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status">{notice}</div>}

      <div className={`site-editor-viewport-frame ${viewport}`}>
        <div className="site-editor-preview">
          <header className="header">
            <div className="nav-shell">
              <span className="brand">
                <img src={shortLogoImage} alt="Hack Club Stanmore" />
              </span>
              <nav className="nav-links" aria-label="Website preview navigation">
                <span>Schedule</span>
                <span>Projects</span>
                <span>About</span>
                <span>Member login</span>
                <span className="nav-join">Join the club</span>
              </nav>
              <span className="header-actions" />
            </div>
          </header>
          {orderedPreview}
        </div>
      </div>

      <div className="site-editor-footer">
        <div>
          <span className={`save-state ${dirty ? "unsaved" : ""}`}>
            {dirty ? "Unsaved changes" : "Ready to publish"}
          </span>
          <small>Save a draft to keep editing later without changing the live site.</small>
        </div>
        <div className="cms-actions">
          <button
            className="button secondary"
            type="button"
            onClick={() => void saveDraft()}
            disabled={saving}
          >
            <Save size={16} /> {saving ? "Saving…" : "Save draft"}
          </button>
          <button
            className="button primary"
            type="button"
            onClick={() => void publish()}
            disabled={saving}
          >
            <Send size={16} /> {saving ? "Publishing…" : "Publish to website"}
          </button>
        </div>
      </div>
    </div>
  );
}
