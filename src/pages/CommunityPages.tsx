import { Code2, Trophy } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { supabaseConfigured } from "../lib/supabase";

export function LeaderboardPage() {
  const rows = [
    ["1", "Maya K.", "38.4h", "12"],
    ["2", "Theo A.", "31.7h", "9"],
    ["3", "Zara M.", "29.2h", "8"],
    ["4", "Sam R.", "24.6h", "7"],
    ["5", "Noor H.", "21.1h", "6"],
  ];

  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">COMMUNITY RANKINGS</span>
        <h1>Leaderboard.</h1>
        <p>
          Weekly activity across the club. Connect Hackatime to populate real
          results.
        </p>
      </div>

      {!supabaseConfigured && (
        <div className="setup-note">
          Hackatime is awaiting integration configuration. The table below is a
          layout preview, not live member data.
        </div>
      )}

      <div className="leaderboard">
        <div className="leaderboard-head">
          <span>Rank</span>
          <span>Member</span>
          <span>Hours</span>
          <span>Projects</span>
        </div>
        {rows.map((row) => (
          <div className="leaderboard-row" key={row[1]}>
            <strong>{row[0]}</strong>
            <b>{row[1]}</b>
            <span>{row[2]}</span>
            <span>{row[3]}</span>
          </div>
        ))}
      </div>
    </Page>
  );
}

export function AboutPage() {
  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">WHO WE ARE</span>
        <h1>Students building at full speed.</h1>
        <p>
          Hack Club Stanmore is an open, curious, and student-led community for
          anyone who wants to make with technology.
        </p>
      </div>

      <div className="about-grid">
        <div>
          <span className="kicker">THE CLUB</span>
          <h2>Make first. Understand more.</h2>
          <p>
            We meet every Monday and Thursday, 3:45–5:00 PM. Bring a laptop, an
            idea, or no idea at all. Organisers help you find a starting point
            and ship something real.
          </p>
        </div>
        <div className="about-art">
          <Code2 size={72} />
          <span>HACK CLUB / STANMORE</span>
        </div>
      </div>
    </Page>
  );
}

export function ResourcesPage() {
  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">FOR MEMBERS</span>
        <h1>Build resources.</h1>
        <p>Tutorials and tools for the current club programme.</p>
      </div>
      <div className="resource-grid">
        <article>
          <span>01</span>
          <h2>Web fundamentals</h2>
          <p>HTML, CSS, JavaScript, and accessible interface patterns.</p>
        </article>
        <article>
          <span>02</span>
          <h2>Git &amp; GitHub</h2>
          <p>
            Version control, collaboration, pull requests, and project
            publishing.
          </p>
        </article>
        <article>
          <span>03</span>
          <h2>Hardware lab</h2>
          <p>
            Arduino, microcontrollers, sensors, and safe prototyping practices.
          </p>
        </article>
      </div>
    </Page>
  );
}

export function SponsorsPage() {
  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">PARTNERS</span>
        <h1>Support the next build.</h1>
        <p>
          Partner with a student-led technology community and help projects
          become real.
        </p>
      </div>
      <div className="partner-card">
        <div>
          <Trophy size={38} />
          <h2>Become a partner</h2>
        </div>
        <p>We welcome hardware, venue, mentorship, and sponsorship support.</p>
        <Link className="button primary" to="/contact">
          Start a conversation <ArrowRight size={18} />
        </Link>
      </div>
    </Page>
  );
}
