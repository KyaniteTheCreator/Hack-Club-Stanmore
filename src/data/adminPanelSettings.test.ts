import { describe, expect, it } from "vitest";
import {
  adminSectionIds,
  defaultAdminPanelSettings,
  normalizeAdminPanelSettings,
} from "./adminPanelSettings";

describe("normalizeAdminPanelSettings", () => {
  it("uses defaults for missing settings", () => {
    expect(normalizeAdminPanelSettings(null)).toEqual(defaultAdminPanelSettings);
  });

  it("keeps a valid custom order and appends missing sections", () => {
    const settings = normalizeAdminPanelSettings({
      navigationOrder: ["users", "overview", "unknown"],
      navigationLabels: { users: "People" },
      showQuickActions: false,
    });

    expect(settings.navigationOrder[0]).toBe("users");
    expect(settings.navigationOrder).toHaveLength(adminSectionIds.length);
    expect(settings.navigationLabels.users).toBe("People");
    expect(settings.navigationLabels.projects).toBe(
      defaultAdminPanelSettings.navigationLabels.projects,
    );
    expect(settings.showQuickActions).toBe(false);
  });

  it("normalizes overview cards and quick actions while preserving their custom order and text", () => {
    const settings = normalizeAdminPanelSettings({
      overviewCards: [
        { id: "projects", label: "My projects", caption: "Needs attention" },
        { id: "invalid", label: "Ignored", caption: "Ignored" },
      ],
      quickActions: [
        {
          id: "applications",
          label: "New applicants",
          description: "Check new applications",
        },
      ],
    });

    expect(settings.overviewCards[0]).toEqual({
      id: "projects",
      label: "My projects",
      caption: "Needs attention",
    });
    expect(settings.overviewCards).toHaveLength(3);
    expect(settings.quickActions[0]).toEqual({
      id: "applications",
      label: "New applicants",
      description: "Check new applications",
    });
    expect(settings.quickActions).toHaveLength(
      defaultAdminPanelSettings.quickActions.length,
    );
  });
});
