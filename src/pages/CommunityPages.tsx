import { ArrowRight, Code2, ExternalLink, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { errorMessage } from "../lib/errorMessage";
import { usePublishedLeaderboard } from "../lib/publicContent";
import { supabase } from "../lib/supabase";

interface MemberResource {
  id: string;
  title: string;
  description: string | null;
  url: string | null;
}

function safeResourceUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

export function LeaderboardPage() {
  const { entries, isPublished } = usePublishedLeaderboard();

  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">COMMUNITY RANKINGS</span>
        <h1>Leaderboard.</h1>
        <p>
          Weekly activity published by the admin team. Coding-time tracking is
          available through{" "}
          <a
            href="https://hackatime.hackclub.com"
            target="_blank"
            rel="noreferrer"
          >
            Hackatime
          </a>
          .
        </p>
      </div>

      {!isPublished && (
        <div className="setup-note">
          This is preview data until an administrator publishes leaderboard
          entries.
        </div>
      )}

      <div className="leaderboard">
        <div className="leaderboard-head">
          <span>Rank</span>
          <span>Member</span>
          <span>Hours</span>
          <span>Projects</span>
        </div>
        {entries.map((entry, index) => (
          <div className="leaderboard-row" key={`${entry.name}-${index}`}>
            <strong>{index + 1}</strong>
            <b>{entry.name}</b>
            <span>{entry.hours}</span>
            <span>{entry.projects}</span>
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
  const [resources, setResources] = useState<MemberResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    void (async () => {
      try {
        const { data, error: loadError } = await supabase
          .from("resources")
          .select("id, title, description, url")
          .order("sort_order", { ascending: true });
        if (!active) return;
        if (loadError) throw loadError;
        setResources((data ?? []) as MemberResource[]);
      } catch (loadError: unknown) {
        if (active) {
          setError(errorMessage(loadError, "Unable to load member resources."));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">FOR MEMBERS</span>
        <h1>Member resources.</h1>
        <p>Useful links, guides, and tools shared by the club.</p>
      </div>
      {error && <div className="setup-note" role="alert">{error}</div>}
      {loading ? (
        <div className="resource-grid resource-grid-loading" role="status" aria-label="Loading resources">
          {[0, 1, 2].map((item) => (
            <div className="resource-skeleton" key={item}>
              <span />
              <span />
              <span />
            </div>
          ))}
        </div>
      ) : resources.length ? (
        <div className="resource-grid">
          {resources.map((resource, index) => {
            const href = safeResourceUrl(resource.url);
            if (!href) return null;
            return (
              <a
                className="resource-link-card"
                href={href}
                key={resource.id}
                target="_blank"
                rel="noreferrer"
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                <h2>{resource.title}</h2>
                {resource.description && <p>{resource.description}</p>}
                <span className="resource-card-link">
                  Open resource <ExternalLink size={15} />
                </span>
              </a>
            );
          })}
        </div>
      ) : (
        <div className="resource-empty">
          <span className="kicker">COMING SOON</span>
          <h2>New links are on the way.</h2>
          <p>Check back soon for resources shared by the club team.</p>
          <Link className="button secondary" to="/">
            Back to the homepage <ArrowRight size={17} />
          </Link>
        </div>
      )}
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
