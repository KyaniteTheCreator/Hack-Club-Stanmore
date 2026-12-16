import { Fragment, useEffect, useRef, useState } from "react";
import type {
  ChangeEvent,
  CSSProperties,
  PointerEvent,
  ReactNode,
} from "react";
import { ArrowRight, GripVertical } from "lucide-react";
import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { mascotImage } from "../data/community";
import {
  defaultHomeContent,
  normalizeHomeContent,
} from "../data/homeContent";
import type {
  CustomHomeElement,
  HomeContent,
  HomeElementOffset,
  HomeSectionId,
  ResponsiveHomeElementOffset,
} from "../data/homeContent";
import {
  projectPath,
  usePublishedProjects,
  usePublishedSchedule,
} from "../lib/publicContent";
import { supabase } from "../lib/supabase";
import { subscribeToHomeContentUpdates } from "../lib/homeContentSync";

type EditorViewport = "desktop" | "mobile";

interface HomePageProps {
  editorContent?: HomeContent;
  onEditorContentChange?: (content: HomeContent) => void;
  editorViewport?: EditorViewport;
  editorDesktopWidth?: number;
  selectedElementId?: string | null;
  onSelectElement?: (id: string) => void;
}

interface DragHandleProps {
  label: string;
  position: HomeElementOffset;
  onMove: (position: HomeElementOffset) => void;
}

function DragHandle({ label, position, onMove }: DragHandleProps) {
  const dragStart = useRef<{
    pointerX: number;
    pointerY: number;
    x: number;
    y: number;
  } | null>(null);

  function startDragging(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      x: position.x,
      y: position.y,
    };
  }

  function drag(event: PointerEvent<HTMLButtonElement>) {
    if (!dragStart.current) return;
    onMove({
      x: dragStart.current.x + event.clientX - dragStart.current.pointerX,
      y: dragStart.current.y + event.clientY - dragStart.current.pointerY,
    });
  }

  function stopDragging() {
    dragStart.current = null;
  }

  return (
    <button
      type="button"
      className="home-editor-drag-handle"
      aria-label={`Drag to move ${label}`}
      title={`Drag to move ${label}`}
      onPointerDown={startDragging}
      onPointerMove={drag}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
    >
      <GripVertical size={14} />
    </button>
  );
}

interface EditableTextProps {
  label: string;
  value: string;
  editing: boolean;
  onChange: (value: string) => void;
  multiline?: boolean;
}

function EditableText({
  label,
  value,
  editing,
  onChange,
  multiline = false,
}: EditableTextProps) {
  if (!editing) return <>{value}</>;
  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => onChange(event.currentTarget.value);

  if (multiline) {
    return (
      <textarea
        aria-label={label}
        className="home-editor-inline"
        rows={2}
        value={value}
        onChange={handleChange}
      />
    );
  }

  return (
    <input
      aria-label={label}
      className="home-editor-inline"
      style={{ width: `${Math.min(Math.max(value.length + 1, 3), 38)}ch` }}
      value={value}
      onChange={handleChange}
    />
  );
}

interface HomeItemProps {
  id: string;
  label: string;
  offsets: ResponsiveHomeElementOffset | undefined;
  viewport: EditorViewport;
  editing: boolean;
  selected: boolean;
  onMove: (position: HomeElementOffset) => void;
  onSelect: () => void;
  className?: string;
  children: ReactNode;
}

function HomeItem({
  id,
  label,
  offsets,
  viewport,
  editing,
  selected,
  onMove,
  onSelect,
  className = "",
  children,
}: HomeItemProps) {
  const position = offsets?.[viewport] ?? { x: 0, y: 0 };
  const style = {
    "--home-item-desktop-x": `${offsets?.desktop.x ?? 0}px`,
    "--home-item-desktop-y": `${offsets?.desktop.y ?? 0}px`,
    "--home-item-mobile-x": `${offsets?.mobile.x ?? 0}px`,
    "--home-item-mobile-y": `${offsets?.mobile.y ?? 0}px`,
  } as CSSProperties;

  return (
    <div
      className={`home-editor-item ${className} ${editing ? "editable" : ""} ${selected ? "selected" : ""}`}
      data-home-item={id}
      style={style}
      onClick={editing ? onSelect : undefined}
    >
      {editing && (
        <DragHandle
          label={label}
          position={position}
          onMove={onMove}
        />
      )}
      {children}
    </div>
  );
}

interface CustomHomeItemProps {
  element: CustomHomeElement;
  viewport: EditorViewport;
  editing: boolean;
  selected: boolean;
  onChange: (element: CustomHomeElement) => void;
  onMove: (position: HomeElementOffset) => void;
  onSelect: () => void;
}

function CustomHomeItem({
  element,
  viewport,
  editing,
  selected,
  onChange,
  onMove,
  onSelect,
}: CustomHomeItemProps) {
  const position = element.position[viewport];
  const style = {
    "--home-canvas-desktop-x": `${element.position.desktop.x}px`,
    "--home-canvas-desktop-y": `${element.position.desktop.y}px`,
    "--home-canvas-mobile-x": `${element.position.mobile.x}px`,
    "--home-canvas-mobile-y": `${element.position.mobile.y}px`,
  } as CSSProperties;

  return (
    <div
      className={`home-custom-element ${editing ? "editable" : ""} ${selected ? "selected" : ""}`}
      style={style}
      onClick={editing ? onSelect : undefined}
    >
      {editing && (
        <DragHandle
          label={element.type === "image" ? "image" : element.type}
          position={position}
          onMove={onMove}
        />
      )}
      {element.type === "text" && (
        <EditableText
          label="Added text"
          value={element.text}
          editing={editing}
          multiline
          onChange={(text) => onChange({ ...element, text })}
        />
      )}
      {element.type === "image" && (
        <img
          src={element.src}
          alt={element.alt}
          style={{ width: `${element.width}px` }}
        />
      )}
      {element.type === "button" &&
        (editing ? (
          <EditableText
            label="Added button text"
            value={element.text}
            editing
            onChange={(text) => onChange({ ...element, text })}
          />
        ) : (
          <a className="button primary" href={element.href}>
            {element.text}
          </a>
        ))}
    </div>
  );
}

export function HomePage({
  editorContent,
  onEditorContentChange,
  editorViewport = "desktop",
  editorDesktopWidth = 1120,
  selectedElementId = null,
  onSelectElement,
}: HomePageProps) {
  const [loadedContent, setLoadedContent] = useState(defaultHomeContent);
  const editing = Boolean(onEditorContentChange);
  const content = editorContent ?? loadedContent;
  const schedule = usePublishedSchedule();
  const projects = usePublishedProjects();

  useEffect(() => {
    const client = supabase;
    if (editorContent || !client) return;
    const database: NonNullable<typeof supabase> = client;
    let active = true;

    async function loadPublishedContent() {
      try {
        const { data, error } = await database
          .from("homepage_content")
          .select("content")
          .eq("id", "home")
          .eq("status", "published")
          .maybeSingle();

        if (!active) return;
        if (error) {
          console.error("Unable to load published homepage content:", error);
          return;
        }
        if (data?.content) setLoadedContent(normalizeHomeContent(data.content));
      } catch (error: unknown) {
        if (active) console.error("Unable to load published homepage content:", error);
      }
    }

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") {
        void loadPublishedContent();
      }
    }

    void loadPublishedContent();
    const unsubscribe = subscribeToHomeContentUpdates(refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [editorContent]);

  function edit(update: (current: HomeContent) => HomeContent) {
    if (onEditorContentChange) onEditorContentChange(update(content));
  }

  function moveElement(
    id: string,
    position: HomeElementOffset,
  ) {
    const mobileScale = 390 / Math.max(editorDesktopWidth, 390);
    edit((current) => {
      const currentOffsets = current.elementOffsets[id] ?? {
        desktop: { x: 0, y: 0 },
        mobile: { x: 0, y: 0 },
      };
      const boundedPosition = {
        x: Math.max(-2000, Math.min(2000, position.x)),
        y: Math.max(-2000, Math.min(2000, position.y)),
      };
      return {
        ...current,
        elementOffsets: {
          ...current.elementOffsets,
          [id]: {
            ...currentOffsets,
            [editorViewport]: {
              ...boundedPosition,
            },
            ...(editorViewport === "desktop"
              ? {
                  mobile: {
                    x: Math.round(boundedPosition.x * mobileScale),
                    y: boundedPosition.y,
                  },
                }
              : {}),
          },
        },
      };
    });
  }

  function moveCustomElement(
    id: string,
    position: HomeElementOffset,
  ) {
    const mobileScale = 390 / Math.max(editorDesktopWidth, 390);
    edit((current) => ({
      ...current,
      customElements: current.customElements.map((element) =>
        element.id === id
          ? {
              ...element,
              position: {
                ...element.position,
                [editorViewport]: {
                  x: Math.max(0, Math.min(3000, position.x)),
                  y: Math.max(0, Math.min(20000, position.y)),
                },
                ...(editorViewport === "desktop"
                  ? {
                      mobile: {
                        x: Math.round(
                          Math.max(0, Math.min(3000, position.x)) *
                            mobileScale,
                        ),
                        y: Math.max(0, Math.min(20000, position.y)),
                      },
                    }
                  : {}),
              },
            }
          : element,
      ),
    }));
  }

  function updateCustomElement(element: CustomHomeElement) {
    edit((current) => ({
      ...current,
      customElements: current.customElements.map((item) =>
        item.id === element.id ? element : item,
      ),
    }));
  }

  const upcoming = schedule.filter((item) => item.status === "upcoming");
  const previewSchedule = upcoming.length ? upcoming.slice(0, 3) : schedule.slice(0, 3);

  function homeItem(
    id: string,
    label: string,
    children: ReactNode,
    className = "",
  ) {
    return (
      <HomeItem
        key={id}
        id={id}
        label={label}
        offsets={content.elementOffsets[id]}
        viewport={editorViewport}
        editing={editing}
        selected={selectedElementId === id}
        onMove={(position) => moveElement(id, position)}
        onSelect={() => onSelectElement?.(id)}
        className={className}
      >
        {children}
      </HomeItem>
    );
  }

  function editableText(
    label: string,
    value: string,
    update: (next: string) => void,
    multiline = false,
  ) {
    return (
      <EditableText
        label={label}
        value={value}
        editing={editing}
        multiline={multiline}
        onChange={update}
      />
    );
  }

  const sections: Record<HomeSectionId, ReactNode> = {
    hero: (
      <section className="hero" key="hero">
        <div className="hero-copy">
          {homeItem(
            "hero.eyebrow",
            "Hero eyebrow",
            <div className="eyebrow">
              <span />
              {editableText("Hero eyebrow", content.hero.eyebrow, (value) =>
                edit((current) => ({
                  ...current,
                  hero: { ...current.hero, eyebrow: value },
                })),
              )}
            </div>,
            "hero-eyebrow-item",
          )}
          {homeItem(
            "hero.heading",
            "Hero heading",
            <h1>
              {editableText("Hero heading", content.hero.heading, (value) =>
                edit((current) => ({
                  ...current,
                  hero: { ...current.hero, heading: value },
                })),
              )}{" "}
              <em>
                {editableText(
                  "Hero highlighted heading",
                  content.hero.emphasis,
                  (value) =>
                    edit((current) => ({
                      ...current,
                      hero: { ...current.hero, emphasis: value },
                    })),
                )}
              </em>
            </h1>,
            "hero-heading-item",
          )}
          {homeItem(
            "hero.description",
            "Hero description",
            <p>
              {editableText(
                "Hero description",
                content.hero.description,
                (value) =>
                  edit((current) => ({
                    ...current,
                    hero: { ...current.hero, description: value },
                  })),
                true,
              )}
            </p>,
            "hero-description-item",
          )}
          {homeItem(
            "hero.actions",
            "Hero buttons",
            <div className="button-row">
              <Link
                className="button primary"
                to="/join"
                onClick={(event) => editing && event.preventDefault()}
              >
                {editableText(
                  "Primary button text",
                  content.hero.primaryAction,
                  (value) =>
                    edit((current) => ({
                      ...current,
                      hero: { ...current.hero, primaryAction: value },
                    })),
                )}{" "}
                <ArrowRight size={18} />
              </Link>
              <Link
                className="button secondary"
                to="/schedule"
                onClick={(event) => editing && event.preventDefault()}
              >
                {editableText(
                  "Secondary button text",
                  content.hero.secondaryAction,
                  (value) =>
                    edit((current) => ({
                      ...current,
                      hero: { ...current.hero, secondaryAction: value },
                    })),
                )}
              </Link>
            </div>,
            "hero-actions-item",
          )}
        </div>

        {homeItem(
          "hero.mascot",
          "Hero image",
          <div className="mascot-stage" aria-label="Hack Club Stanmore mascot">
            <div className="pixel-grid" />
            <img
              src={mascotImage}
              alt="Hack Club Stanmore mascot coding on a laptop"
            />
            <span className="status-chip">
              <span /> Club is active
            </span>
          </div>,
          "hero-mascot-item",
        )}
      </section>
    ),
    ticker: (
      <section className="ticker" aria-label="Community values" key="ticker">
        {content.ticker.map((value, index) => (
          <Fragment key={`${value}-${index}`}>
            {index > 0 && <b>+</b>}
            {homeItem(
              `ticker.${index}`,
              `Ticker item ${index + 1}`,
              <span>
                {editableText(`Ticker item ${index + 1}`, value, (next) =>
                  edit((current) => {
                    const ticker = [...current.ticker];
                    ticker[index] = next;
                    return { ...current, ticker };
                  }),
                )}
              </span>,
              "ticker-editor-item",
            )}
          </Fragment>
        ))}
      </section>
    ),
    programme: (
      <section key="programme" className="home-content-section">
        <section className="section-heading">
          {homeItem(
            "programme.heading",
            "Programme heading",
            <div>
              <span className="kicker">
                {editableText(
                  "Programme label",
                  content.programme.kicker,
                  (value) =>
                    edit((current) => ({
                      ...current,
                      programme: { ...current.programme, kicker: value },
                    })),
                )}
              </span>
              <h2>
                {editableText(
                  "Programme title",
                  content.programme.title,
                  (value) =>
                    edit((current) => ({
                      ...current,
                      programme: { ...current.programme, title: value },
                    })),
                )}
              </h2>
            </div>,
          )}
          {homeItem(
            "programme.link",
            "Programme link",
            <Link
              to="/schedule"
              onClick={(event) => editing && event.preventDefault()}
            >
              {editableText(
                "Programme link text",
                content.programme.linkLabel,
                (value) =>
                  edit((current) => ({
                    ...current,
                    programme: { ...current.programme, linkLabel: value },
                  })),
              )}{" "}
              <ArrowRight size={16} />
            </Link>,
            "home-editor-link-item",
          )}
        </section>
        <div className="schedule-strip">
          {previewSchedule.map((item, index) =>
            homeItem(
              `programme.card.${index}`,
              `Programme item ${index + 1}`,
              <article className="programme-card">
                <span className="month">{item.month}</span>
                <div>
                  <p>{item.date}</p>
                  <h3>{item.title}</h3>
                  <span>{item.description}</span>
                </div>
              </article>,
            ),
          )}
        </div>
      </section>
    ),
    stats: (
      <section className="stats home-content-section" key="stats">
        {content.stats.map((stat, index) => (
          homeItem(
            `stats.${index}`,
            `Statistic ${index + 1}`,
            <>
              <strong>
                {editableText(
                  `Statistic ${index + 1} value`,
                  stat.value,
                  (value) =>
                    edit((current) => {
                      const stats = [...current.stats];
                      stats[index] = { ...stats[index], value };
                      return { ...current, stats };
                    }),
                )}
              </strong>
              <span>
                {editableText(
                  `Statistic ${index + 1} caption`,
                  stat.label,
                  (value) =>
                    edit((current) => {
                      const stats = [...current.stats];
                      stats[index] = { ...stats[index], label: value };
                      return { ...current, stats };
                    }),
                )}
              </span>
            </>,
            "stat-editor-item",
          )
        ))}
      </section>
    ),
    projects: (
      <section className="home-content-section" key="projects">
        <section className="section-heading projects-heading">
          {homeItem(
            "projects.heading",
            "Projects heading",
            <div>
              <span className="kicker">
                {editableText("Projects label", content.projects.kicker, (value) =>
                  edit((current) => ({
                    ...current,
                    projects: { ...current.projects, kicker: value },
                  })),
                )}
              </span>
              <h2>
                {editableText("Projects title", content.projects.title, (value) =>
                  edit((current) => ({
                    ...current,
                    projects: { ...current.projects, title: value },
                  })),
                )}
              </h2>
            </div>,
          )}
          {homeItem(
            "projects.link",
            "Projects link",
            <Link
              to="/projects"
              onClick={(event) => editing && event.preventDefault()}
            >
              {editableText(
                "Projects link text",
                content.projects.linkLabel,
                (value) =>
                  edit((current) => ({
                    ...current,
                    projects: { ...current.projects, linkLabel: value },
                  })),
              )}{" "}
              <ArrowRight size={16} />
            </Link>,
            "home-editor-link-item",
          )}
        </section>
        <div className="project-grid">
          {projects.slice(0, 3).map((project, index) =>
            homeItem(
              `projects.card.${index}`,
              `Project card ${index + 1}`,
              <Link
                className="project-card"
                to={projectPath(project)}
                onClick={(event) => editing && event.preventDefault()}
              >
                <img src={project.image} alt="" />
                <div>
                  <span>{project.category}</span>
                  <h3>{project.title}</h3>
                  <p>by {project.creator}</p>
                </div>
              </Link>,
            ),
          )}
        </div>
      </section>
    ),
    cta: (
      <section className="cta home-content-section" key="cta">
        {homeItem(
          "cta.heading",
          "Callout heading",
          <div>
            <span className="kicker">
              {editableText("Callout label", content.cta.kicker, (value) =>
                edit((current) => ({
                  ...current,
                  cta: { ...current.cta, kicker: value },
                })),
              )}
            </span>
            <h2>
              {editableText("Callout title", content.cta.title, (value) =>
                edit((current) => ({
                  ...current,
                  cta: { ...current.cta, title: value },
                })),
              )}
            </h2>
          </div>,
        )}
        {homeItem(
          "cta.content",
          "Callout content",
          <div>
            <p>
              {editableText(
                "Callout description",
                content.cta.description,
                (value) =>
                  edit((current) => ({
                    ...current,
                    cta: { ...current.cta, description: value },
                  })),
                true,
              )}
            </p>
            <Link
              className="button light"
              to="/join"
              onClick={(event) => editing && event.preventDefault()}
            >
              {editableText("Callout button text", content.cta.buttonLabel, (value) =>
                edit((current) => ({
                  ...current,
                  cta: { ...current.cta, buttonLabel: value },
                })),
              )}{" "}
              <ArrowRight size={18} />
            </Link>
          </div>,
        )}
      </section>
    ),
  };

  const orderedSections: ReactNode[] = [];
  let pageSections: ReactNode[] = [];
  const flushPageSections = () => {
    if (pageSections.length) {
      orderedSections.push(
        <Page wide key={`page-${orderedSections.length}`}>
          {pageSections}
        </Page>,
      );
      pageSections = [];
    }
  };
  for (const section of content.sectionOrder) {
    if (section === "hero" || section === "ticker") {
      flushPageSections();
      orderedSections.push(sections[section]);
    } else {
      pageSections.push(sections[section]);
    }
  }
  flushPageSections();

  return (
    <div className={`homepage-preview-flow ${editing ? "home-page-editing" : ""}`}>
      {orderedSections}
      {content.customElements.length > 0 && (
        <div className="home-custom-layer">
          {content.customElements.map((element) => (
            <CustomHomeItem
              key={element.id}
              element={element}
              viewport={editorViewport}
              editing={editing}
              selected={selectedElementId === element.id}
              onChange={updateCustomElement}
              onMove={(position) => moveCustomElement(element.id, position)}
              onSelect={() => onSelectElement?.(element.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
