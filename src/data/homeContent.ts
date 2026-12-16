export const homeSectionIds = [
  "hero",
  "ticker",
  "programme",
  "stats",
  "projects",
  "cta",
] as const;

export type HomeSectionId = (typeof homeSectionIds)[number];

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
};

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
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
  };
}
