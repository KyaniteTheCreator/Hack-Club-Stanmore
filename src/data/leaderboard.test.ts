import { describe, expect, it } from "vitest";
import { defaultLeaderboard, normalizeLeaderboard } from "./leaderboard";

describe("normalizeLeaderboard", () => {
  it("uses preview rows if published data is missing", () => {
    expect(normalizeLeaderboard(null)).toEqual(defaultLeaderboard);
  });

  it("keeps valid rows and skips malformed entries", () => {
    expect(
      normalizeLeaderboard({
        entries: [
          { name: "Ada", hours: "4h", projects: "2" },
          { name: "Bad", hours: 2, projects: "1" },
        ],
      }),
    ).toEqual([{ name: "Ada", hours: "4h", projects: "2" }]);
  });
});
