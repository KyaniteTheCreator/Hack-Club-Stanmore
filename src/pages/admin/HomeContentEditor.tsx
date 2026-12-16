import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Image as ImageIcon,
  Keyboard,
  Plus,
  Redo2,
  Save,
  Send,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import {
  defaultHomeContent,
  normalizeHomeContent,
} from "../../data/homeContent";
import type {
  CustomHomeElement,
  HomeContent,
  HomeSectionId,
} from "../../data/homeContent";
import type { AdminSectionId } from "../../data/adminPanelSettings";
import { Header } from "../../components/layout/Header";
import { HomePage } from "../HomePage";
import { supabase } from "../../lib/supabase";
import { errorMessage } from "../../lib/errorMessage";
import { announceHomeContentUpdated } from "../../lib/homeContentSync";

type EditorViewport = "desktop" | "mobile";

interface HomeContentEditorProps {
  onDone: () => void;
  onNavigateToPanel: (panel: AdminSectionId) => void;
}

const sectionLabels: Record<HomeSectionId, string> = {
  hero: "Hero",
  ticker: "Values ticker",
  programme: "Programme",
  stats: "Community stats",
  projects: "Project gallery",
  cta: "Join the club",
};

const imageMimeExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const maximumImageSize = 5 * 1024 * 1024;

export function HomeContentEditor({
  onDone,
  onNavigateToPanel,
}: HomeContentEditorProps) {
  const [content, setContent] = useState(defaultHomeContent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [viewport, setViewport] = useState<EditorViewport>("desktop");
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [desktopPreviewWidth, setDesktopPreviewWidth] = useState(1120);
  const undoStack = useRef<HomeContent[]>([]);
  const redoStack = useRef<HomeContent[]>([]);
  const imageInput = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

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
          setError(errorMessage(loadError, "Unable to load homepage content."));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setDesktopPreviewWidth(Math.max(entry.contentRect.width, 390));
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  function edit(update: (current: HomeContent) => HomeContent) {
    const next = update(content);
    if (next === content) return;
    undoStack.current = [...undoStack.current.slice(-59), content];
    redoStack.current = [];
    setContent(next);
    setDirty(true);
    setError("");
    setNotice("");
  }

  function undo() {
    const previous = undoStack.current.pop();
    if (!previous) return;
    redoStack.current.push(content);
    setContent(previous);
    setDirty(true);
    setError("");
    setNotice("");
  }

  function redo() {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(content);
    setContent(next);
    setDirty(true);
    setError("");
    setNotice("");
  }

  function duplicateSelectedElement() {
    const selected = content.customElements.find(
      (element) => element.id === selectedElementId,
    );
    if (!selected) return;
    const duplicate: CustomHomeElement = {
      ...selected,
      id: crypto.randomUUID(),
      position: {
        desktop: {
          x: Math.min(3000, selected.position.desktop.x + 24),
          y: Math.min(20000, selected.position.desktop.y + 24),
        },
        mobile: {
          x: Math.min(3000, selected.position.mobile.x + 12),
          y: Math.min(20000, selected.position.mobile.y + 24),
        },
      },
    };
    edit((current) => ({
      ...current,
      customElements: [...current.customElements, duplicate],
    }));
    setSelectedElementId(duplicate.id);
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
      const sectionOrder = [...current.sectionOrder];
      sectionOrder.splice(currentIndex, 1);
      sectionOrder.splice(targetIndex, 0, section);
      return { ...current, sectionOrder };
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

  async function saveDraft(): Promise<boolean> {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await writeContent("home-draft", "draft");
      setDirty(false);
      setNotice("Draft saved. The live website is unchanged.");
      return true;
    } catch (saveError: unknown) {
      setError(errorMessage(saveError, "Unable to save draft."));
      return false;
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
      announceHomeContentUpdated();
      setDirty(false);
      setNotice("Your changes are now live on the website.");
    } catch (publishError: unknown) {
      setError(errorMessage(publishError, "Unable to publish homepage changes."));
    } finally {
      setSaving(false);
    }
  }

  async function finishEditing() {
    if (dirty && !(await saveDraft())) return;
    onDone();
  }

  async function navigateToPanel(panel: AdminSectionId) {
    if (dirty && !(await saveDraft())) return;
    onNavigateToPanel(panel);
  }

  function initialPosition(index: number) {
    return {
      desktop: { x: 90, y: 210 + index * 75 },
      mobile: { x: 18, y: 230 + index * 75 },
    };
  }

  function addText() {
    const id = crypto.randomUUID();
    const element: CustomHomeElement = {
      id,
      type: "text",
      text: "Click to edit this text",
      position: initialPosition(content.customElements.length),
    };
    edit((current) => ({
      ...current,
      customElements: [...current.customElements, element],
    }));
    setSelectedElementId(id);
  }

  function addButton() {
    const id = crypto.randomUUID();
    const element: CustomHomeElement = {
      id,
      type: "button",
      text: "New button",
      href: "/join",
      position: initialPosition(content.customElements.length),
    };
    edit((current) => ({
      ...current,
      customElements: [...current.customElements, element],
    }));
    setSelectedElementId(id);
  }

  async function addImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    if (!imageMimeExtensions[file.type] || file.size > maximumImageSize) {
      setError("Choose a JPG, PNG, WebP, or GIF image no larger than 5 MB.");
      return;
    }
    if (!supabase) {
      setError("Supabase is not configured, so images cannot be uploaded.");
      return;
    }

    setUploading(true);
    setError("");
    setNotice("");
    const storagePath = `site-assets/${crypto.randomUUID()}.${imageMimeExtensions[file.type]}`;
    try {
      const { error: uploadError } = await supabase.storage
        .from("project-images")
        .upload(storagePath, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });
      if (uploadError) throw uploadError;

      const src = supabase.storage
        .from("project-images")
        .getPublicUrl(storagePath).data.publicUrl;
      const id = crypto.randomUUID();
      const element: CustomHomeElement = {
        id,
        type: "image",
        src,
        alt: file.name.replace(/\.[^.]+$/, ""),
        width: 320,
        storagePath,
        position: initialPosition(content.customElements.length),
      };
      edit((current) => ({
        ...current,
        customElements: [...current.customElements, element],
      }));
      setSelectedElementId(id);
    } catch (uploadError: unknown) {
      setError(errorMessage(uploadError, "Unable to upload the image."));
    } finally {
      setUploading(false);
    }
  }

  function updateCustomElement(element: CustomHomeElement) {
    edit((current) => ({
      ...current,
      customElements: current.customElements.map((item) =>
        item.id === element.id ? element : item,
      ),
    }));
  }

  async function removeSelectedElement() {
    const selected = content.customElements.find(
      (element) => element.id === selectedElementId,
    );
    if (!selected) return;

    edit((current) => ({
      ...current,
      customElements: current.customElements.filter(
        (element) => element.id !== selected.id,
      ),
    }));
    setSelectedElementId(null);
  }

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      const command = event.metaKey || event.ctrlKey;
      const typing =
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.matches("input, textarea, select"));
      const key = event.key.toLowerCase();

      if (command && key === "s") {
        event.preventDefault();
        void saveDraft();
        return;
      }
      if (command && event.shiftKey && key === "p") {
        event.preventDefault();
        void publish();
        return;
      }
      if (typing) return;
      if (command && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (command && key === "y") {
        event.preventDefault();
        redo();
      } else if (command && key === "d") {
        event.preventDefault();
        duplicateSelectedElement();
      } else if (event.key === "Delete" || event.key === "Backspace") {
        if (content.customElements.some((item) => item.id === selectedElementId)) {
          event.preventDefault();
          void removeSelectedElement();
        }
      } else if (event.key === "Escape") {
        setSelectedElementId(null);
      } else if (event.key === "?") {
        setShortcutsOpen((open) => !open);
      } else if (key === "t") {
        addText();
      } else if (key === "i") {
        imageInput.current?.click();
      } else if (key === "b") {
        addButton();
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [content, selectedElementId, saving, uploading]);

  const selectedCustomElement = content.customElements.find(
    (element) => element.id === selectedElementId,
  );

  if (loading) {
    return (
      <main className="visual-editor-workspace">
        <div className="visual-editor-loading" role="status">
          Loading homepage editor…
        </div>
      </main>
    );
  }

  return (
    <main className="visual-editor-workspace">
      <header className="visual-editor-topbar">
        <div className="visual-editor-current-page">
          <button
            type="button"
            className="visual-editor-back"
            onClick={() => void finishEditing()}
            aria-label="Back to dashboard"
            title="Back to dashboard"
          >
            <ArrowLeft size={17} />
          </button>
          <div className="visual-editor-page-mark">H</div>
          <div>
            <span>Currently editing page</span>
            <strong>Homepage</strong>
          </div>
        </div>
        <nav className="visual-editor-page-nav" aria-label="Pages to edit">
          <button type="button" className="active" aria-current="page">
            Homepage
          </button>
          <button type="button" onClick={() => void navigateToPanel("resources")}>
            Member resources
          </button>
          <button type="button" onClick={() => void navigateToPanel("schedules")}>
            Schedule
          </button>
          <button type="button" onClick={() => void navigateToPanel("projects")}>
            Projects
          </button>
        </nav>
        <div className="visual-editor-top-actions">
          <button
            type="button"
            className="icon-button visual-editor-history-button"
            disabled={!undoStack.current.length}
            onClick={undo}
            title="Undo (Ctrl/⌘+Z)"
            aria-label="Undo"
          >
            <Undo2 size={17} />
          </button>
          <button
            type="button"
            className="icon-button visual-editor-history-button"
            disabled={!redoStack.current.length}
            onClick={redo}
            title="Redo (Ctrl/⌘+Shift+Z)"
            aria-label="Redo"
          >
            <Redo2 size={17} />
          </button>
          <button
            type="button"
            className="icon-button visual-editor-shortcuts-button"
            onClick={() => setShortcutsOpen((open) => !open)}
            title="Keyboard shortcuts (?)"
            aria-label="Show keyboard shortcuts"
          >
            <Keyboard size={17} />
          </button>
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
          <span className={`save-state ${dirty ? "unsaved" : ""}`}>
            {dirty ? "Unsaved changes" : "All changes saved"}
          </span>
          <button
            className="button primary visual-editor-done"
            type="button"
            disabled={saving}
            onClick={() => void finishEditing()}
          >
            {saving ? "Saving…" : "Done"}
          </button>
        </div>
      </header>

      <div className="visual-editor-layout">
        <div
          ref={canvasRef}
          className={`visual-editor-canvas-area ${viewport === "mobile" ? "mobile-preview" : ""}`}
        >
          <div className="visual-editor-site-preview">
            <Header />
            <HomePage
              editorContent={content}
              onEditorContentChange={(nextContent) =>
                edit(() => nextContent)
              }
              editorViewport={viewport}
              editorDesktopWidth={desktopPreviewWidth}
              selectedElementId={selectedElementId}
              onSelectElement={setSelectedElementId}
            />
          </div>
        </div>

        <aside className="visual-editor-sidebar">
          <div className="visual-editor-sidebar-heading">
            <span className="kicker">PAGE BUILDER</span>
            <h2>Homepage</h2>
            <p>Click text to edit it. Drag handles to move items. Desktop moves automatically scale to mobile.</p>
          </div>

          <div className="visual-editor-add-grid">
            <button type="button" onClick={addText}>
              <Type size={17} /> Add text
            </button>
            <button
              type="button"
              onClick={() => imageInput.current?.click()}
              disabled={uploading}
            >
              <ImageIcon size={17} /> {uploading ? "Uploading…" : "Add image"}
            </button>
            <input
              ref={imageInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              hidden
              onChange={(event) => void addImage(event)}
            />
            <button type="button" onClick={addButton}>
              <Plus size={17} /> Add button
            </button>
          </div>

          {error && <div className="form-error" role="alert">{error}</div>}
          {notice && (
            <div className="success-note" role="status">
              {notice}
              {notice.includes("now live") && (
                <a
                  className="visual-editor-view-live"
                  href={import.meta.env.BASE_URL}
                  target="_blank"
                  rel="noreferrer"
                >
                  View live website
                </a>
              )}
            </div>
          )}

          <div className="visual-editor-section-list" aria-label="Homepage sections">
            {content.sectionOrder.map((section, index) => (
              <div className="visual-editor-section-row" key={section}>
                <span>{sectionLabels[section]}</span>
                <div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Move ${sectionLabels[section]} up`}
                    disabled={index === 0}
                    onClick={() => moveSection(section, index - 1)}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Move ${sectionLabels[section]} down`}
                    disabled={index === content.sectionOrder.length - 1}
                    onClick={() => moveSection(section, index + 1)}
                  >
                    <ArrowDown size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <section className="visual-editor-inspector">
            <h3>{selectedCustomElement ? "Selected item" : "Item settings"}</h3>
            {selectedCustomElement?.type === "text" && (
              <label>
                Text
                <textarea
                  rows={4}
                  value={selectedCustomElement.text}
                  onChange={(event) =>
                    updateCustomElement({
                      ...selectedCustomElement,
                      text: event.target.value,
                    })
                  }
                />
              </label>
            )}
            {selectedCustomElement?.type === "image" && (
              <>
                <label>
                  Image description
                  <input
                    value={selectedCustomElement.alt}
                    onChange={(event) =>
                      updateCustomElement({
                        ...selectedCustomElement,
                        alt: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Image width
                  <input
                    type="number"
                    min={80}
                    max={900}
                    value={selectedCustomElement.width}
                    onChange={(event) =>
                      updateCustomElement({
                        ...selectedCustomElement,
                        width: Number(event.target.value),
                      })
                    }
                  />
                </label>
              </>
            )}
            {selectedCustomElement?.type === "button" && (
              <>
                <label>
                  Button text
                  <input
                    value={selectedCustomElement.text}
                    onChange={(event) =>
                      updateCustomElement({
                        ...selectedCustomElement,
                        text: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Link destination
                  <input
                    value={selectedCustomElement.href}
                    onChange={(event) =>
                      updateCustomElement({
                        ...selectedCustomElement,
                        href: event.target.value,
                      })
                    }
                  />
                </label>
              </>
            )}
            {selectedCustomElement ? (
              <>
                <label>
                  X position ({viewport})
                  <input
                    type="number"
                    min={0}
                    max={3000}
                    value={selectedCustomElement.position[viewport].x}
                    onChange={(event) =>
                      updateCustomElement({
                        ...selectedCustomElement,
                        position: {
                          ...selectedCustomElement.position,
                          [viewport]: {
                            ...selectedCustomElement.position[viewport],
                            x: Number(event.target.value),
                          },
                        },
                      })
                    }
                  />
                </label>
                <label>
                  Y position ({viewport})
                  <input
                    type="number"
                    min={0}
                    max={20000}
                    value={selectedCustomElement.position[viewport].y}
                    onChange={(event) =>
                      updateCustomElement({
                        ...selectedCustomElement,
                        position: {
                          ...selectedCustomElement.position,
                          [viewport]: {
                            ...selectedCustomElement.position[viewport],
                            y: Number(event.target.value),
                          },
                        },
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  className="button danger"
                  onClick={() => void removeSelectedElement()}
                >
                  <Trash2 size={16} /> Remove item
                </button>
              </>
            ) : (
              <p>
                {selectedElementId
                  ? "Use the text directly on the page to edit it. Drag its handle to reposition it."
                  : "Select an added item or click text on the page to edit it."}
              </p>
            )}
          </section>

          <div className="visual-editor-publish">
            <span className={`save-state ${dirty ? "unsaved" : ""}`}>
              {dirty ? "Unsaved changes" : "Ready to publish"}
            </span>
            <button
              className="button secondary"
              type="button"
              onClick={() => void saveDraft()}
              disabled={saving || uploading}
            >
              <Save size={16} /> {saving ? "Saving…" : "Save draft"}
            </button>
            <button
              className="button primary"
              type="button"
              onClick={() => void publish()}
              disabled={saving || uploading}
            >
              <Send size={16} /> {saving ? "Publishing…" : "Publish to website"}
            </button>
          </div>
        </aside>
      </div>
      {shortcutsOpen && (
        <section
          className="visual-editor-shortcuts"
          role="dialog"
          aria-label="Keyboard shortcuts"
        >
          <div className="visual-editor-shortcuts-heading">
            <div>
              <span className="kicker">QUICK ACTIONS</span>
              <h2>Keyboard shortcuts</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => setShortcutsOpen(false)}
              aria-label="Close keyboard shortcuts"
            >
              <X size={16} />
            </button>
          </div>
          <dl>
            <div><dt>Add text</dt><dd><kbd>T</kbd></dd></div>
            <div><dt>Add image</dt><dd><kbd>I</kbd></dd></div>
            <div><dt>Add button</dt><dd><kbd>B</kbd></dd></div>
            <div><dt>Duplicate selected item</dt><dd><kbd>Ctrl</kbd> + <kbd>D</kbd></dd></div>
            <div><dt>Undo / redo</dt><dd><kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Y</kbd></dd></div>
            <div><dt>Save draft</dt><dd><kbd>Ctrl</kbd> + <kbd>S</kbd></dd></div>
            <div><dt>Publish</dt><dd><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd></dd></div>
            <div><dt>Remove selected item</dt><dd><kbd>Delete</kbd></dd></div>
            <div><dt>Show this panel</dt><dd><kbd>?</kbd></dd></div>
          </dl>
        </section>
      )}
    </main>
  );
}
