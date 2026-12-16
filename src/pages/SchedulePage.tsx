import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { createSlug } from "../data/community";
import { usePublishedSchedule } from "../lib/publicContent";

export function SchedulePage() {
  const [filter, setFilter] = useState<"all" | "upcoming" | "completed">("all");
  const scheduleEntries = usePublishedSchedule();
  const visibleEntries = scheduleEntries.filter(
    (entry) => filter === "all" || entry.status === filter,
  );

  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">2026–27 PROGRAMME</span>
        <h1>The schedule.</h1>
        <p>
          Repeated build nights, technical challenges, and room to make your own
          thing.
        </p>
      </div>

      <div className="filter-tabs">
        <button
          className={filter === "all" ? "active" : ""}
          onClick={() => setFilter("all")}
        >
          All sessions
        </button>
        <button
          className={filter === "upcoming" ? "active" : ""}
          onClick={() => setFilter("upcoming")}
        >
          Upcoming
        </button>
        <button
          className={filter === "completed" ? "active" : ""}
          onClick={() => setFilter("completed")}
        >
          Completed
        </button>
      </div>

      <div className="full-schedule">
        {visibleEntries.map((entry) => (
          <article key={entry.title}>
            <time>
              <span>{entry.month}</span>
              <strong>{entry.date.split(" ")[0]}</strong>
            </time>
            <div>
              <span className={`status ${entry.status}`}>{entry.status}</span>
              <h2>{entry.title}</h2>
              <p>{entry.description}</p>
            </div>
            <Link
              className="circle-button"
              to={`/schedule/${createSlug(entry.title)}`}
              aria-label={`Details for ${entry.title}`}
            >
              <ArrowRight />
            </Link>
          </article>
        ))}
      </div>
    </Page>
  );
}

export function ScheduleDetailPage() {
  const { slug } = useParams();
  const scheduleEntries = usePublishedSchedule();
  const entry = scheduleEntries.find((item) => createSlug(item.title) === slug);

  if (!entry) {
    return (
      <Page>
        <div className="page-hero">
          <span className="kicker">SCHEDULE</span>
          <h1>Activity not found.</h1>
          <Link className="button secondary" to="/schedule">
            Back to schedule
          </Link>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">
          {entry.month} · {entry.status}
        </span>
        <h1>{entry.title}</h1>
        <p>{entry.description}</p>
      </div>
      <div className="partner-card">
        <div>
          <h2>{entry.date}</h2>
        </div>
        <p>
          This activity is part of the 2026–27 Hack Club Stanmore programme.
        </p>
        <Link className="button primary" to="/join">
          Join the club <ArrowRight size={18} />
        </Link>
      </div>
    </Page>
  );
}
