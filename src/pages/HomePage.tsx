import { Fragment, ReactNode, useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import {
  mascotImage,
} from "../data/community";
import {
  defaultHomeContent,
  HomeSectionId,
  normalizeHomeContent,
} from "../data/homeContent";
import {
  projectPath,
  usePublishedProjects,
  usePublishedSchedule,
} from "../lib/publicContent";
import { supabase } from "../lib/supabase";

export function HomePage() {
  const [content, setContent] = useState(defaultHomeContent);
  const schedule = usePublishedSchedule();
  const projects = usePublishedProjects();

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    void (async () => {
      try {
        const { data, error } = await supabase
          .from("homepage_content")
          .select("content")
          .eq("id", "home")
          .eq("status", "published")
          .maybeSingle();

        if (!active) return;
        if (error) {
          console.error("Unable to load published homepage content:", error);
          return;
        }
        if (data?.content) setContent(normalizeHomeContent(data.content));
      } catch (error: unknown) {
        if (active) console.error("Unable to load published homepage content:", error);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const upcoming = schedule.filter((item) => item.status === "upcoming");
  const previewSchedule = upcoming.length ? upcoming.slice(0, 3) : schedule.slice(0, 3);

  const sections: Record<HomeSectionId, ReactNode> = {
    hero: (
      <section className="hero" key="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span /> {content.hero.eyebrow}
          </div>
          <h1>
            {content.hero.heading} <em>{content.hero.emphasis}</em>
          </h1>
          <p>{content.hero.description}</p>
          <div className="button-row">
            <Link className="button primary" to="/join">
              {content.hero.primaryAction} <ArrowRight size={18} />
            </Link>
            <Link className="button secondary" to="/schedule">
              {content.hero.secondaryAction}
            </Link>
          </div>
        </div>

        <div className="mascot-stage" aria-label="Hack Club Stanmore mascot">
          <div className="pixel-grid" />
          <img
            src={mascotImage}
            alt="Hack Club Stanmore mascot coding on a laptop"
          />
          <span className="status-chip">
            <span /> Club is active
          </span>
        </div>
      </section>
    ),
    ticker: (
      <section className="ticker" aria-label="Community values" key="ticker">
        {content.ticker.map((value, index) => (
          <Fragment key={`${value}-${index}`}>
            {index > 0 && <b>+</b>}
            <span>{value}</span>
          </Fragment>
        ))}
      </section>
    ),
    programme: (
      <section key="programme" className="home-content-section">
        <section className="section-heading">
          <div>
            <span className="kicker">{content.programme.kicker}</span>
            <h2>{content.programme.title}</h2>
          </div>
          <Link to="/schedule">
            {content.programme.linkLabel} <ArrowRight size={16} />
          </Link>
        </section>
        <div className="schedule-strip">
          {previewSchedule.map((item) => (
            <article className="programme-card" key={item.title}>
              <span className="month">{item.month}</span>
              <div>
                <p>{item.date}</p>
                <h3>{item.title}</h3>
                <span>{item.description}</span>
              </div>
            </article>
          ))}
        </div>
      </section>
    ),
    stats: (
      <section className="stats home-content-section" key="stats">
        {content.stats.map((stat, index) => (
          <div key={`${stat.label}-${index}`}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
          </div>
        ))}
      </section>
    ),
    projects: (
      <section className="home-content-section" key="projects">
        <section className="section-heading projects-heading">
          <div>
            <span className="kicker">{content.projects.kicker}</span>
            <h2>{content.projects.title}</h2>
          </div>
          <Link to="/projects">
            {content.projects.linkLabel} <ArrowRight size={16} />
          </Link>
        </section>
        <div className="project-grid">
          {projects.slice(0, 3).map((project) => (
            <Link
              className="project-card"
              to={projectPath(project)}
              key={project.title}
            >
              <img src={project.image} alt="" />
              <div>
                <span>{project.category}</span>
                <h3>{project.title}</h3>
                <p>by {project.creator}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    ),
    cta: (
      <section className="cta home-content-section" key="cta">
        <div>
          <span className="kicker">{content.cta.kicker}</span>
          <h2>{content.cta.title}</h2>
        </div>
        <div>
          <p>{content.cta.description}</p>
          <Link className="button light" to="/join">
            {content.cta.buttonLabel} <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    ),
  };

  const orderedSections: ReactNode[] = [];
  let pageSections: ReactNode[] = [];
  const flushPageSections = () => {
    if (pageSections.length) {
      orderedSections.push(
        <Page wide key={`page-${orderedSections.length}`}>
          {pageSections}
        </Page>,
      );
      pageSections = [];
    }
  };
  for (const section of content.sectionOrder) {
    if (section === "hero" || section === "ticker") {
      flushPageSections();
      orderedSections.push(sections[section]);
    } else {
      pageSections.push(sections[section]);
    }
  }
  flushPageSections();

  return (
    <div className="homepage-preview-flow">{orderedSections}</div>
  );
}
