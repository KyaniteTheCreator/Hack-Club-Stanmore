import { describe, expect, it } from "vitest";
import {
  defaultHomeContent,
  normalizeHomeContent,
} from "./homeContent";

describe("normalizeHomeContent", () => {
  it("uses safe defaults for missing or malformed content", () => {
    expect(normalizeHomeContent(null)).toEqual(defaultHomeContent);
    expect(
      normalizeHomeContent({
        hero: { heading: 42 },
        sectionOrder: ["invalid"],
      }),
    ).toEqual(defaultHomeContent);
  });

  it("preserves valid edits while deduplicating and completing section order", () => {
    const result = normalizeHomeContent({
      hero: { heading: "Build", emphasis: "together." },
      sectionOrder: ["projects", "projects", "unknown"],
    });

    expect(result.hero).toMatchObject({
      heading: "Build",
      emphasis: "together.",
    });
    expect(result.sectionOrder).toEqual([
      "hero",
      "ticker",
      "projects",
      "programme",
      "stats",
      "cta",
    ]);
  });

  it("adds the movable hero and ticker before a pre-existing saved section order", () => {
    const result = normalizeHomeContent({
      sectionOrder: ["stats", "programme", "projects", "cta"],
    });

    expect(result.sectionOrder).toEqual([
      "hero",
      "ticker",
      "stats",
      "programme",
      "projects",
      "cta",
    ]);
  });
});
