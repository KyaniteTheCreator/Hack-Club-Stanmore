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

  it("normalizes freeform item positions, content, and safe links", () => {
    const result = normalizeHomeContent({
      elementOffsets: {
        "hero.heading": {
          desktop: { x: 120, y: -40 },
          mobile: { x: 12, y: 30 },
        },
        ignored: { desktop: { x: "large", y: 0 } },
      },
      customElements: [
        {
          id: "custom-text",
          type: "text",
          text: "Welcome",
          position: { desktop: { x: 220, y: 480 } },
        },
        {
          id: "unsafe-link",
          type: "button",
          text: "Bad URL",
          href: "javascript:alert(1)",
          position: {},
        },
        { id: "bad-image", type: "image", src: "javascript:alert(1)" },
      ],
    });

    expect(result.elementOffsets["hero.heading"]).toEqual({
      desktop: { x: 120, y: -40 },
      mobile: { x: 12, y: 30 },
    });
    expect(result.customElements).toEqual([
      expect.objectContaining({ id: "custom-text", text: "Welcome" }),
      expect.objectContaining({ id: "unsafe-link", href: "/" }),
    ]);
  });
});
