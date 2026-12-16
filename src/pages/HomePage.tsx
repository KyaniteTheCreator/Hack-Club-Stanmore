import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import {
  createSlug,
  featuredProjects,
  mascotImage,
  scheduleEntries,
} from "../data/community";

export function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span /> STUDENT-LED CODING CLUB
          </div>
          <h1>
            Make <em>what’s next.</em>
          </h1>
          <p>
            Learn by building real things with people who care about code,
            design, and ideas.
          </p>
          <div className="button-row">
            <Link className="button primary" to="/join">
              Join the club <ArrowRight size={18} />
            </Link>
            <Link className="button secondary" to="/schedule">
              Explore the programme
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

      <section className="ticker" aria-label="Community values">
        <span>BUILD</span>
        <b>+</b>
        <span>SHIP</span>
        <b>+</b>
        <span>LEARN</span>
        <b>+</b>
        <span>REPEAT</span>
      </section>

      <Page wide>
        <section className="section-heading">
          <div>
            <span className="kicker">THE PROGRAMME</span>
            <h2>Next up</h2>
          </div>
          <Link to="/schedule">
            View full schedule <ArrowRight size={16} />
          </Link>
        </section>

        <div className="schedule-strip">
          {scheduleEntries.slice(2, 5).map((item) => (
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

        <section className="stats">
          <div>
            <strong>4,000+</strong>
            <span>Hack Clubs worldwide</span>
          </div>
          <div>
            <strong>Weekly</strong>
            <span>Build sessions</span>
          </div>
          <div>
            <strong>All levels</strong>
            <span>Welcome</span>
          </div>
          <div>
            <strong>100%</strong>
            <span>Student-led</span>
          </div>
        </section>

        <section className="section-heading projects-heading">
          <div>
            <span className="kicker">COMMUNITY WORK</span>
            <h2>Built here</h2>
          </div>
          <Link to="/projects">
            All projects <ArrowRight size={16} />
          </Link>
        </section>

        <div className="project-grid">
          {featuredProjects.map((project) => (
            <Link
              className="project-card"
              to={`/projects/${createSlug(project.title)}`}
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

        <section className="cta">
          <div>
            <span className="kicker">READY TO BUILD?</span>
            <h2>Bring your curiosity.</h2>
          </div>
          <div>
            <p>
              No experience required. Just a laptop and something you want to
              make.
            </p>
            <Link className="button light" to="/join">
              Apply to join <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      </Page>
    </>
  );
}
