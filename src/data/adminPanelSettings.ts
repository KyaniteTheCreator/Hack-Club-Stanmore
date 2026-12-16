export const adminSectionIds = [
  "overview",
  "content",
  "resources",
  "schedules",
  "projects",
  "applications",
  "leaderboard",
  "users",
  "settings",
] as const;

export type AdminSectionId = (typeof adminSectionIds)[number];
export type OverviewCardId = "applications" | "projects" | "schedules";
export type QuickActionId = "content" | "resources" | "schedules" | "projects" | "applications";

export interface OverviewCardSetting {
  id: OverviewCardId;
  label: string;
  caption: string;
}

export interface QuickActionSetting {
  id: QuickActionId;
  label: string;
  description: string;
}

export interface AdminPanelSettings {
  dashboardTitle: string;
  brandName: string;
  overviewSubtitle: string;
  navigationOrder: AdminSectionId[];
  navigationLabels: Record<AdminSectionId, string>;
  showOverviewStats: boolean;
  showQuickActions: boolean;
  overviewCards: OverviewCardSetting[];
  quickActions: QuickActionSetting[];
}

export const defaultOverviewCards: OverviewCardSetting[] = [
  { id: "applications", label: "Joining applications", caption: "All submissions" },
  { id: "projects", label: "Project submissions", caption: "Waiting for review" },
  { id: "schedules", label: "Schedule drafts", caption: "Not published yet" },
];

export const defaultQuickActions: QuickActionSetting[] = [
  {
    id: "content",
    label: "Edit homepage",
    description: "Update text and rearrange sections",
  },
  {
    id: "resources",
    label: "Edit member resources",
    description: "Add, update, and publish useful links",
  },
  {
    id: "schedules",
    label: "Manage schedule",
    description: "Create and publish club sessions",
  },
  {
    id: "projects",
    label: "Review projects",
    description: "Approve work for the gallery",
  },
  {
    id: "applications",
    label: "Review applications",
    description: "Follow up with new members",
  },
];

export const defaultAdminPanelSettings: AdminPanelSettings = {
  dashboardTitle: "Overview",
  brandName: "CONTROL ROOM",
  overviewSubtitle: "Manage the site, review submissions, and keep the club moving.",
  navigationOrder: [...adminSectionIds],
  navigationLabels: {
    overview: "Overview",
    content: "Site editor",
    resources: "Member resources",
    schedules: "Schedules",
    projects: "Projects",
    applications: "Applications",
    leaderboard: "Leaderboard",
    users: "Users",
    settings: "Edit admin panel",
  },
  showOverviewStats: true,
  showQuickActions: true,
  overviewCards: defaultOverviewCards,
  quickActions: defaultQuickActions,
};

const adminSectionIdSet: Set<string> = new Set(adminSectionIds);
const overviewCardIdSet: Set<string> = new Set(
  defaultOverviewCards.map((card) => card.id),
);
const quickActionIdSet: Set<string> = new Set(
  defaultQuickActions.map((action) => action.id),
);

function normalizeOverviewCards(value: unknown): OverviewCardSetting[] {
  if (!Array.isArray(value)) return defaultOverviewCards;
  const saved = new Map<string, OverviewCardSetting>();
  for (const item of value) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    if (
      typeof row.id === "string" &&
      overviewCardIdSet.has(row.id) &&
      typeof row.label === "string" &&
      typeof row.caption === "string"
    ) {
      saved.set(row.id, {
        id: row.id as OverviewCardId,
        label: row.label,
        caption: row.caption,
      });
    }
  }
  return [
    ...Array.from(saved.values()),
    ...defaultOverviewCards.filter((card) => !saved.has(card.id)),
  ];
}

function normalizeQuickActions(value: unknown): QuickActionSetting[] {
  if (!Array.isArray(value)) return defaultQuickActions;
  const saved = new Map<string, QuickActionSetting>();
  for (const item of value) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    if (
      typeof row.id === "string" &&
      quickActionIdSet.has(row.id) &&
      typeof row.label === "string" &&
      typeof row.description === "string"
    ) {
      saved.set(row.id, {
        id: row.id as QuickActionId,
        label: row.label,
        description: row.description,
      });
    }
  }
  return [
    ...Array.from(saved.values()),
    ...defaultQuickActions.filter((action) => !saved.has(action.id)),
  ];
}

export function normalizeAdminPanelSettings(value: unknown): AdminPanelSettings {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return defaultAdminPanelSettings;
  }
  const saved = value as Partial<AdminPanelSettings>;
  const labels: Record<string, unknown> =
    saved.navigationLabels &&
    typeof saved.navigationLabels === "object" &&
    !Array.isArray(saved.navigationLabels)
      ? saved.navigationLabels as Record<string, unknown>
      : {};
  const navigationOrder = Array.isArray(saved.navigationOrder)
    ? saved.navigationOrder.filter(
        (id): id is AdminSectionId =>
          typeof id === "string" &&
          adminSectionIdSet.has(id),
      )
    : [];
  const completeOrder = [
    ...navigationOrder,
    ...adminSectionIds.filter((id) => !navigationOrder.includes(id)),
  ];

  return {
    dashboardTitle:
      typeof saved.dashboardTitle === "string"
        ? saved.dashboardTitle
        : defaultAdminPanelSettings.dashboardTitle,
    brandName:
      typeof saved.brandName === "string"
        ? saved.brandName
        : defaultAdminPanelSettings.brandName,
    overviewSubtitle:
      typeof saved.overviewSubtitle === "string"
        ? saved.overviewSubtitle
        : defaultAdminPanelSettings.overviewSubtitle,
    navigationOrder: completeOrder,
    navigationLabels: Object.fromEntries(
      adminSectionIds.map((id) => [
        id,
        typeof labels[id] === "string"
          ? labels[id]
          : defaultAdminPanelSettings.navigationLabels[id],
      ]),
    ) as Record<AdminSectionId, string>,
    showOverviewStats:
      typeof saved.showOverviewStats === "boolean"
        ? saved.showOverviewStats
        : defaultAdminPanelSettings.showOverviewStats,
    showQuickActions:
      typeof saved.showQuickActions === "boolean"
        ? saved.showQuickActions
        : defaultAdminPanelSettings.showQuickActions,
    overviewCards: normalizeOverviewCards(saved.overviewCards),
    quickActions: normalizeQuickActions(saved.quickActions),
  };
}
