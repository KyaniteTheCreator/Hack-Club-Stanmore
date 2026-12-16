import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Save } from "lucide-react";
import {
  adminSectionIds,
  defaultAdminPanelSettings,
  type AdminPanelSettings,
  type AdminSectionId,
  type OverviewCardId,
  type QuickActionId,
} from "../../data/adminPanelSettings";
import { supabase } from "../../lib/supabase";

interface AdminPanelEditorProps {
  settings: AdminPanelSettings;
  onSaved: (settings: AdminPanelSettings) => void;
}

export function AdminPanelEditor({
  settings,
  onSaved,
}: AdminPanelEditorProps) {
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  function updateLabel(id: AdminSectionId, label: string) {
    setDraft((current) => ({
      ...current,
      navigationLabels: { ...current.navigationLabels, [id]: label },
    }));
    setNotice("");
  }

  function moveSection(id: AdminSectionId, offset: -1 | 1) {
    setDraft((current) => {
      const index = current.navigationOrder.indexOf(id);
      const target = index + offset;
      if (target < 0 || target >= current.navigationOrder.length) return current;
      const navigationOrder = [...current.navigationOrder];
      [navigationOrder[index], navigationOrder[target]] = [
        navigationOrder[target],
        navigationOrder[index],
      ];
      return { ...current, navigationOrder };
    });
    setNotice("");
  }

  function moveOverviewCard(id: OverviewCardId, offset: -1 | 1) {
    setDraft((current) => {
      const index = current.overviewCards.findIndex((card) => card.id === id);
      const target = index + offset;
      if (target < 0 || target >= current.overviewCards.length) return current;
      const overviewCards = [...current.overviewCards];
      [overviewCards[index], overviewCards[target]] = [
        overviewCards[target],
        overviewCards[index],
      ];
      return { ...current, overviewCards };
    });
    setNotice("");
  }

  function updateOverviewCard(
    id: OverviewCardId,
    field: "label" | "caption",
    value: string,
  ) {
    setDraft((current) => ({
      ...current,
      overviewCards: current.overviewCards.map((card) =>
        card.id === id ? { ...card, [field]: value } : card,
      ),
    }));
    setNotice("");
  }

  function moveQuickAction(id: QuickActionId, offset: -1 | 1) {
    setDraft((current) => {
      const index = current.quickActions.findIndex((action) => action.id === id);
      const target = index + offset;
      if (target < 0 || target >= current.quickActions.length) return current;
      const quickActions = [...current.quickActions];
      [quickActions[index], quickActions[target]] = [
        quickActions[target],
        quickActions[index],
      ];
      return { ...current, quickActions };
    });
    setNotice("");
  }

  function updateQuickAction(
    id: QuickActionId,
    field: "label" | "description",
    value: string,
  ) {
    setDraft((current) => ({
      ...current,
      quickActions: current.quickActions.map((action) =>
        action.id === id ? { ...action, [field]: value } : action,
      ),
    }));
    setNotice("");
  }

  async function save() {
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }
    if (
      !draft.dashboardTitle.trim() ||
      !draft.brandName.trim() ||
      Object.values(draft.navigationLabels).some((label) => !label.trim()) ||
      draft.overviewCards.some(
        (card) => !card.label.trim() || !card.caption.trim(),
      ) ||
      draft.quickActions.some(
        (action) => !action.label.trim() || !action.description.trim(),
      )
    ) {
      setError(
        "Complete the dashboard title, branding, navigation, and overview labels.",
      );
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: saveError } = await supabase
        .from("homepage_content")
        .upsert(
          {
            id: "admin-settings",
            content: draft,
            status: "draft",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" },
        );
      if (saveError) throw saveError;
      onSaved(draft);
      setNotice("Admin panel settings saved.");
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save admin panel settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  function restoreDefaults() {
    setDraft(defaultAdminPanelSettings);
    setNotice("");
    setError("");
  }

  return (
    <div className="admin-panel-stack">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">WORKSPACE SETTINGS</span>
          <h2>Edit admin panel</h2>
          <p>Customize the dashboard identity, navigation, and overview layout.</p>
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status">{notice}</div>}

      <div className="cms-card">
        <h3>Dashboard identity</h3>
        <div className="cms-field-grid">
          <label>
            Sidebar brand
            <input
              value={draft.brandName}
              onChange={(event) =>
                setDraft({ ...draft, brandName: event.target.value })
              }
            />
          </label>
          <label>
            Overview title
            <input
              value={draft.dashboardTitle}
              onChange={(event) =>
                setDraft({ ...draft, dashboardTitle: event.target.value })
              }
            />
          </label>
          <label className="cms-field-wide">
            Overview description
            <textarea
              rows={2}
              value={draft.overviewSubtitle}
              onChange={(event) =>
                setDraft({ ...draft, overviewSubtitle: event.target.value })
              }
            />
          </label>
        </div>
      </div>

      <div className="cms-card">
        <div>
          <h3>Sidebar navigation</h3>
          <p>Change labels and move sections with the arrow controls.</p>
        </div>
        <div className="admin-nav-editor">
          {draft.navigationOrder.map((id, index) => (
            <div className="admin-nav-editor-row" key={id}>
              <label>
                {id}
                <input
                  value={draft.navigationLabels[id]}
                  onChange={(event) => updateLabel(id, event.target.value)}
                />
              </label>
              <div>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Move ${draft.navigationLabels[id]} up`}
                  disabled={index === 0}
                  onClick={() => moveSection(id, -1)}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Move ${draft.navigationLabels[id]} down`}
                  disabled={index === adminSectionIds.length - 1}
                  onClick={() => moveSection(id, 1)}
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="cms-card">
        <h3>Overview layout</h3>
        <label className="admin-setting-toggle">
          <input
            type="checkbox"
            checked={draft.showOverviewStats}
            onChange={(event) =>
              setDraft({ ...draft, showOverviewStats: event.target.checked })
            }
          />
          Show overview count cards
        </label>
        <label className="admin-setting-toggle">
          <input
            type="checkbox"
            checked={draft.showQuickActions}
            onChange={(event) =>
              setDraft({ ...draft, showQuickActions: event.target.checked })
            }
          />
          Show quick action shortcuts
        </label>
      </div>

      <div className="cms-card">
        <div>
          <h3>Overview cards</h3>
          <p>Rename the count cards and change their order on the overview.</p>
        </div>
        <div className="admin-nav-editor">
          {draft.overviewCards.map((card, index) => (
            <div className="admin-overview-editor-row" key={card.id}>
              <label>
                Card title
                <input
                  value={card.label}
                  onChange={(event) =>
                    updateOverviewCard(card.id, "label", event.target.value)
                  }
                />
              </label>
              <label>
                Caption
                <input
                  value={card.caption}
                  onChange={(event) =>
                    updateOverviewCard(card.id, "caption", event.target.value)
                  }
                />
              </label>
              <div>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Move ${card.label} up`}
                  disabled={index === 0}
                  onClick={() => moveOverviewCard(card.id, -1)}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Move ${card.label} down`}
                  disabled={index === draft.overviewCards.length - 1}
                  onClick={() => moveOverviewCard(card.id, 1)}
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            </div>
          ))}
          {draft.overviewCards.length === 0 && (
            <p>No overview cards configured.</p>
          )}
        </div>
      </div>

      <div className="cms-card">
        <div>
          <h3>Quick actions</h3>
          <p>Rename the shortcuts, update their descriptions, and reorder them.</p>
        </div>
        <div className="admin-nav-editor">
          {draft.quickActions.map((action, index) => (
            <div className="admin-overview-editor-row" key={action.id}>
              <label>
                Action title
                <input
                  value={action.label}
                  onChange={(event) =>
                    updateQuickAction(action.id, "label", event.target.value)
                  }
                />
              </label>
              <label>
                Description
                <input
                  value={action.description}
                  onChange={(event) =>
                    updateQuickAction(
                      action.id,
                      "description",
                      event.target.value,
                    )
                  }
                />
              </label>
              <div>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Move ${action.label} up`}
                  disabled={index === 0}
                  onClick={() => moveQuickAction(action.id, -1)}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Move ${action.label} down`}
                  disabled={index === draft.quickActions.length - 1}
                  onClick={() => moveQuickAction(action.id, 1)}
                >
                  <ArrowDown size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="cms-actions">
        <button
          className="button secondary"
          type="button"
          onClick={restoreDefaults}
        >
          Restore defaults
        </button>
        <button
          className="button primary"
          type="button"
          disabled={saving}
          onClick={() => void save()}
        >
          <Save size={16} /> {saving ? "Saving…" : "Save settings"}
        </button>
      </div>
    </div>
  );
}
