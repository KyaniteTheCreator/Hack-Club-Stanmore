import { FormEvent, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Link as LinkIcon,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { errorMessage } from "../../lib/errorMessage";

interface MemberResource {
  id: string;
  title: string;
  description: string;
  url: string;
  is_published: boolean;
  sort_order: number;
}

interface ResourceDraft {
  title: string;
  description: string;
  url: string;
  is_published: boolean;
}

const emptyDraft: ResourceDraft = {
  title: "",
  description: "",
  url: "",
  is_published: true,
};

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function ResourcesManager() {
  const [resources, setResources] = useState<MemberResource[]>([]);
  const [draft, setDraft] = useState<ResourceDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadResources() {
    if (!supabase) {
      setLoading(false);
      setError("Supabase is not configured for this deployment.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: loadError } = await supabase
        .from("resources")
        .select("id, title, description, url, is_published, sort_order")
        .order("sort_order", { ascending: true })
        .order("title", { ascending: true });
      if (loadError) throw loadError;
      setResources(
        (data ?? []).map((resource) => ({
          ...resource,
          description: resource.description ?? "",
          url: resource.url ?? "",
        })),
      );
      setError("");
    } catch (loadError: unknown) {
      setError(errorMessage(loadError, "Unable to load member resources."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadResources();
  }, []);

  function startEditing(resource: MemberResource) {
    setEditingId(resource.id);
    setDraft({
      title: resource.title,
      description: resource.description,
      url: resource.url,
      is_published: resource.is_published,
    });
    setError("");
    setNotice("");
  }

  function cancelEditing() {
    setEditingId(null);
    setDraft(emptyDraft);
  }

  async function saveResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }
    const title = draft.title.trim();
    const url = draft.url.trim();
    if (!title || !isHttpUrl(url)) {
      setError("Enter a title and a valid http:// or https:// link.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    const values = {
      title,
      description: draft.description.trim(),
      url,
      audience: "members",
      is_published: draft.is_published,
    };
    try {
      const result = editingId
        ? await supabase.from("resources").update(values).eq("id", editingId)
        : await supabase.from("resources").insert({
            ...values,
            sort_order: resources.length,
          });
      if (result.error) throw result.error;
      setNotice(editingId ? "Resource updated." : "Resource added.");
      cancelEditing();
      await loadResources();
    } catch (saveError: unknown) {
      setError(errorMessage(saveError, "Unable to save this resource."));
    } finally {
      setSaving(false);
    }
  }

  async function togglePublished(resource: MemberResource) {
    if (!supabase) return;
    setError("");
    setNotice("");
    try {
      const { error: updateError } = await supabase
        .from("resources")
        .update({ is_published: !resource.is_published })
        .eq("id", resource.id);
      if (updateError) throw updateError;
      setResources((current) =>
        current.map((item) =>
          item.id === resource.id
            ? { ...item, is_published: !resource.is_published }
            : item,
        ),
      );
      setNotice(
        resource.is_published
          ? "Resource hidden from members."
          : "Resource published for members.",
      );
    } catch (updateError: unknown) {
      setError(errorMessage(updateError, "Unable to change the resource's visibility."));
    }
  }

  async function removeResource(resource: MemberResource) {
    if (!supabase || !window.confirm(`Remove "${resource.title}"?`)) return;
    setError("");
    setNotice("");
    try {
      const { error: deleteError } = await supabase
        .from("resources")
        .delete()
        .eq("id", resource.id);
      if (deleteError) throw deleteError;
      setResources((current) =>
        current.filter((item) => item.id !== resource.id),
      );
      if (editingId === resource.id) cancelEditing();
      setNotice("Resource removed.");
    } catch (deleteError: unknown) {
      setError(errorMessage(deleteError, "Unable to remove this resource."));
    }
  }

  async function moveResource(resource: MemberResource, offset: -1 | 1) {
    const client = supabase;
    if (!client) return;
    const currentIndex = resources.findIndex((item) => item.id === resource.id);
    const nextIndex = currentIndex + offset;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= resources.length) return;
    const nextResources = [...resources];
    [nextResources[currentIndex], nextResources[nextIndex]] = [
      nextResources[nextIndex],
      nextResources[currentIndex],
    ];

    setError("");
    setNotice("");
    try {
      const updates = await Promise.all(
        nextResources.map((item, index) =>
          client
            .from("resources")
            .update({ sort_order: index })
            .eq("id", item.id),
        ),
      );
      const failedUpdate = updates.find((result) => result.error);
      if (failedUpdate?.error) throw failedUpdate.error;
      setResources(nextResources.map((item, index) => ({
        ...item,
        sort_order: index,
      })));
    } catch (moveError: unknown) {
      setError(errorMessage(moveError, "Unable to reorder member resources."));
      await loadResources();
    }
  }

  return (
    <div className="admin-panel-stack resources-manager">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">WEBSITE CONTENT</span>
          <h2>Member resources</h2>
          <p>Add useful links for members. Only published links appear on the website.</p>
        </div>
        <span className="admin-count">{resources.length} links</span>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status">{notice}</div>}

      <form className="cms-card resource-edit-form" onSubmit={(event) => void saveResource(event)}>
        <div className="cms-card-heading">
          <div>
            <h3>{editingId ? "Edit link" : "Add a member link"}</h3>
            <p>Use a full http:// or https:// address.</p>
          </div>
          {editingId && (
            <button type="button" className="icon-button" onClick={cancelEditing} aria-label="Cancel editing">
              <X size={17} />
            </button>
          )}
        </div>
        <div className="cms-field-grid">
          <label>
            Link title
            <input
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              maxLength={120}
              required
            />
          </label>
          <label>
            Link URL
            <input
              type="url"
              value={draft.url}
              onChange={(event) => setDraft({ ...draft, url: event.target.value })}
              placeholder="https://example.com"
              required
            />
          </label>
          <label className="cms-field-wide">
            Short description
            <textarea
              rows={2}
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              maxLength={500}
            />
          </label>
          <label className="resource-publish-toggle">
            <input
              type="checkbox"
              checked={draft.is_published}
              onChange={(event) => setDraft({ ...draft, is_published: event.target.checked })}
            />
            Publish this link for members
          </label>
        </div>
        <div className="resource-form-actions">
          {editingId && (
            <button type="button" className="button secondary" onClick={cancelEditing}>
              Cancel
            </button>
          )}
          <button type="submit" className="button primary" disabled={saving}>
            {saving ? "Saving…" : <><Save size={16} /> {editingId ? "Save link" : <><Plus size={16} /> Add link</>}</>}
          </button>
        </div>
      </form>

      <section className="resource-admin-list" aria-label="Member links">
        {loading ? (
          <div className="resource-admin-skeleton" role="status">Loading member links…</div>
        ) : resources.length === 0 ? (
          <div className="admin-empty">
            <LinkIcon size={28} />
            <h3>No member links yet</h3>
            <p>Add the first link above; it will appear on the Resources page when published.</p>
          </div>
        ) : (
          resources.map((resource, index) => (
            <article className="resource-admin-row" key={resource.id}>
              <div className="resource-admin-order">
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Move ${resource.title} up`}
                  disabled={index === 0}
                  onClick={() => void moveResource(resource, -1)}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Move ${resource.title} down`}
                  disabled={index === resources.length - 1}
                  onClick={() => void moveResource(resource, 1)}
                >
                  <ArrowDown size={15} />
                </button>
              </div>
              <div className="resource-admin-copy">
                <div>
                  <span className={`resource-visibility ${resource.is_published ? "published" : ""}`}>
                    {resource.is_published ? "Published" : "Draft"}
                  </span>
                  <h3>{resource.title}</h3>
                </div>
                <p>{resource.description || resource.url}</p>
                <a href={resource.url} target="_blank" rel="noreferrer">
                  Open link <ExternalLink size={14} />
                </a>
              </div>
              <div className="resource-admin-actions">
                <button
                  type="button"
                  className="icon-button"
                  aria-label={resource.is_published ? `Hide ${resource.title}` : `Publish ${resource.title}`}
                  onClick={() => void togglePublished(resource)}
                >
                  {resource.is_published ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Edit ${resource.title}`}
                  onClick={() => startEditing(resource)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  className="icon-button danger-icon"
                  aria-label={`Remove ${resource.title}`}
                  onClick={() => void removeResource(resource)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
