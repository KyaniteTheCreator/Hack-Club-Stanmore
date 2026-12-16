export interface LeaderboardEntry {
  name: string;
  hours: string;
  projects: string;
}

export const defaultLeaderboard: LeaderboardEntry[] = [
  { name: "Maya K.", hours: "38.4h", projects: "12" },
  { name: "Theo A.", hours: "31.7h", projects: "9" },
  { name: "Zara M.", hours: "29.2h", projects: "8" },
  { name: "Sam R.", hours: "24.6h", projects: "7" },
  { name: "Noor H.", hours: "21.1h", projects: "6" },
];

export function normalizeLeaderboard(value: unknown): LeaderboardEntry[] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return defaultLeaderboard;
  }
  const entries = (value as { entries?: unknown }).entries;
  if (!Array.isArray(entries)) return defaultLeaderboard;

  const normalized = entries.flatMap((entry) => {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
      return [];
    }
    const row = entry as Record<string, unknown>;
    if (
      typeof row.name !== "string" ||
      typeof row.hours !== "string" ||
      typeof row.projects !== "string"
    ) {
      return [];
    }
    return [{ name: row.name, hours: row.hours, projects: row.projects }];
  });
  return normalized;
}
