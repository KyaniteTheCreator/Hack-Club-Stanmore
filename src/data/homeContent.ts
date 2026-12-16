export const homeSectionIds = [
  "hero",
  "ticker",
  "programme",
  "stats",
  "projects",
  "cta",
] as const;

export type HomeSectionId = (typeof homeSectionIds)[number];

export interface HomeElementOffset {
  x: number;
  y: number;
}

export interface ResponsiveHomeElementOffset {
  desktop: HomeElementOffset;
  mobile: HomeElementOffset;
}

export interface HomeCanvasPosition {
  x: number;
  y: number;
}

interface CustomHomeElementBase {
  id: string;
  position: {
    desktop: HomeCanvasPosition;
    mobile: HomeCanvasPosition;
  };
}

export interface CustomTextElement extends CustomHomeElementBase {
  type: "text";
  text: string;
}

export interface CustomImageElement extends CustomHomeElementBase {
  type: "image";
  src: string;
  alt: string;
  width: number;
  storagePath?: string;
}

export interface CustomButtonElement extends CustomHomeElementBase {
  type: "button";
  text: string;
  href: string;
}

export type CustomHomeElement =
  | CustomTextElement
  | CustomImageElement
  | CustomButtonElement;

export interface HomeContent {
  hero: {
    eyebrow: string;
    heading: string;
    emphasis: string;
    description: string;
    primaryAction: string;
    secondaryAction: string;
  };
  ticker: string[];
  programme: {
    kicker: string;
    title: string;
    linkLabel: string;
  };
  stats: Array<{
    value: string;
    label: string;
  }>;
  projects: {
    kicker: string;
    title: string;
    linkLabel: string;
  };
  cta: {
    kicker: string;
    title: string;
    description: string;
    buttonLabel: string;
  };
  sectionOrder: HomeSectionId[];
  elementOffsets: Record<string, ResponsiveHomeElementOffset>;
  customElements: CustomHomeElement[];
}

export const defaultHomeContent: HomeContent = {
  hero: {
    eyebrow: "STUDENT-LED CODING CLUB",
    heading: "Make",
    emphasis: "what’s next.",
    description:
      "Learn by building real things with people who care about code, design, and ideas.",
    primaryAction: "Join the club",
    secondaryAction: "Explore the programme",
  },
  ticker: ["BUILD", "SHIP", "LEARN", "REPEAT"],
  programme: {
    kicker: "THE PROGRAMME",
    title: "Next up",
    linkLabel: "View full schedule",
  },
  stats: [
    { value: "4,000+", label: "Hack Clubs worldwide" },
    { value: "Weekly", label: "Build sessions" },
    { value: "All levels", label: "Welcome" },
    { value: "100%", label: "Student-led" },
  ],
  projects: {
    kicker: "COMMUNITY WORK",
    title: "Built here",
    linkLabel: "All projects",
  },
  cta: {
    kicker: "READY TO BUILD?",
    title: "Bring your curiosity.",
    description:
      "No experience required. Just a laptop and something you want to make.",
    buttonLabel: "Apply to join",
  },
  sectionOrder: [...homeSectionIds],
  elementOffsets: {},
  customElements: [],
};

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function boundedNumber(
  value: unknown,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(maximum, Math.max(minimum, value));
}

function normalizeOffset(value: unknown): HomeElementOffset {
  const offset = record(value);
  return {
    x: boundedNumber(offset.x, 0, -2000, 2000),
    y: boundedNumber(offset.y, 0, -2000, 2000),
  };
}

function normalizeElementOffsets(
  value: unknown,
): Record<string, ResponsiveHomeElementOffset> {
  const values = record(value);
  return Object.fromEntries(
    Object.entries(values)
      .filter(([id]) => /^[a-z0-9._-]{1,80}$/i.test(id))
      .slice(0, 100)
      .map(([id, item]) => {
        const responsive = record(item);
        return [
          id,
          {
            desktop: normalizeOffset(responsive.desktop),
            mobile: normalizeOffset(responsive.mobile),
          },
        ];
      }),
  );
}

function safeWebUrl(value: unknown, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const candidate = value.trim();
  if (candidate.startsWith("/") && !candidate.startsWith("//")) return candidate;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" || url.protocol === "http:"
      ? candidate
      : fallback;
  } catch {
    return fallback;
  }
}

function normalizeCanvasPosition(value: unknown): HomeCanvasPosition {
  const position = record(value);
  return {
    x: boundedNumber(position.x, 8, 0, 100),
    y: boundedNumber(position.y, 320, 0, 20000),
  };
}

function normalizeCustomElements(value: unknown): CustomHomeElement[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 50).flatMap((item): CustomHomeElement[] => {
    const element = record(item);
    const id =
      typeof element.id === "string" && /^[a-z0-9._-]{1,80}$/i.test(element.id)
        ? element.id
        : "";
    if (!id) return [];
    const position = record(element.position);
    const responsivePosition = {
      desktop: normalizeCanvasPosition(position.desktop),
      mobile: normalizeCanvasPosition(position.mobile),
    };

    if (element.type === "text" && typeof element.text === "string") {
      return [{
        id,
        type: "text",
        text: element.text.slice(0, 3000),
        position: responsivePosition,
      }];
    }

    if (element.type === "image") {
      const src = safeWebUrl(element.src);
      if (!src) return [];
      return [{
        id,
        type: "image",
        src,
        alt: text(element.alt, "").slice(0, 300),
        width: boundedNumber(element.width, 320, 80, 900),
        ...(typeof element.storagePath === "string" &&
        /^site-assets\/[a-z0-9._-]{1,120}$/i.test(element.storagePath)
          ? { storagePath: element.storagePath }
          : {}),
        position: responsivePosition,
      }];
    }

    if (element.type === "button" && typeof element.text === "string") {
      return [{
        id,
        type: "button",
        text: element.text.slice(0, 200),
        href: safeWebUrl(element.href, "/"),
        position: responsivePosition,
      }];
    }

    return [];
  });
}

function normalizeStats(value: unknown): HomeContent["stats"] {
  if (!Array.isArray(value)) return defaultHomeContent.stats;

  const stats = value.slice(0, 4).map((item, index) => {
    const stat = record(item);
    const fallback = defaultHomeContent.stats[index];
    return {
      value: text(stat.value, fallback?.value ?? ""),
      label: text(stat.label, fallback?.label ?? ""),
    };
  });

  return stats.length > 0 ? stats : defaultHomeContent.stats;
}

function normalizeTicker(value: unknown): string[] {
  if (!Array.isArray(value)) return defaultHomeContent.ticker;
  const ticker = value
    .slice(0, 4)
    .map((item, index) => text(item, defaultHomeContent.ticker[index] ?? ""));
  return ticker.length > 0 ? ticker : defaultHomeContent.ticker;
}

function normalizeOrder(value: unknown): HomeSectionId[] {
  const order = Array.isArray(value)
    ? value.filter(
        (id): id is HomeSectionId =>
          typeof id === "string" &&
          homeSectionIds.includes(id as HomeSectionId),
      )
    : [];
  const uniqueOrder = [...new Set(order)];
  const newlyMovableSections = (["hero", "ticker"] as const).filter(
    (id) => !uniqueOrder.includes(id),
  );
  const includedSections = new Set<HomeSectionId>([
    ...newlyMovableSections,
    ...uniqueOrder,
  ]);
  return [
    ...newlyMovableSections,
    ...uniqueOrder,
    ...homeSectionIds.filter((id) => !includedSections.has(id)),
  ];
}

export function normalizeHomeContent(value: unknown): HomeContent {
  const content = record(value);
  const hero = record(content.hero);
  const programme = record(content.programme);
  const projects = record(content.projects);
  const cta = record(content.cta);

  return {
    hero: {
      eyebrow: text(hero.eyebrow, defaultHomeContent.hero.eyebrow),
      heading: text(hero.heading, defaultHomeContent.hero.heading),
      emphasis: text(hero.emphasis, defaultHomeContent.hero.emphasis),
      description: text(hero.description, defaultHomeContent.hero.description),
      primaryAction: text(
        hero.primaryAction,
        defaultHomeContent.hero.primaryAction,
      ),
      secondaryAction: text(
        hero.secondaryAction,
        defaultHomeContent.hero.secondaryAction,
      ),
    },
    ticker: normalizeTicker(content.ticker),
    programme: {
      kicker: text(programme.kicker, defaultHomeContent.programme.kicker),
      title: text(programme.title, defaultHomeContent.programme.title),
      linkLabel: text(
        programme.linkLabel,
        defaultHomeContent.programme.linkLabel,
      ),
    },
    stats: normalizeStats(content.stats),
    projects: {
      kicker: text(projects.kicker, defaultHomeContent.projects.kicker),
      title: text(projects.title, defaultHomeContent.projects.title),
      linkLabel: text(
        projects.linkLabel,
        defaultHomeContent.projects.linkLabel,
      ),
    },
    cta: {
      kicker: text(cta.kicker, defaultHomeContent.cta.kicker),
      title: text(cta.title, defaultHomeContent.cta.title),
      description: text(cta.description, defaultHomeContent.cta.description),
      buttonLabel: text(cta.buttonLabel, defaultHomeContent.cta.buttonLabel),
    },
    sectionOrder: normalizeOrder(content.sectionOrder),
    elementOffsets: normalizeElementOffsets(content.elementOffsets),
    customElements: normalizeCustomElements(content.customElements),
  };
}
