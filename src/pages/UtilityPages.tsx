import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { Page } from "../components/ui/Page";
import { supabase } from "../lib/supabase";

interface SearchResult {
  title: string;
  description: string;
  href: string;
  type: string;
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const term = (params.get("q") ?? "").trim().toLowerCase();
    if (!term) {
      setResults([]);
      setSearched(false);
      return;
    }
    setSearched(true);
    const staticResults: SearchResult[] = [
      { title: "About Hack Club Stanmore", description: "Meet the club and learn what we do.", href: "/about", type: "Page" },
      { title: "Join Us", description: "Apply to join the club.", href: "/join", type: "Page" },
      { title: "Schedule", description: "Upcoming club sessions and events.", href: "/schedule", type: "Page" },
      { title: "Projects", description: "Published projects by the community.", href: "/projects", type: "Page" },
      { title: "Contact", description: "Send a question or partnership enquiry.", href: "/contact", type: "Page" },
    ].filter((item) => `${item.title} ${item.description}`.toLowerCase().includes(term));

    if (!supabase) {
      setResults(staticResults);
      return;
    }

    let active = true;
    void Promise.all([
      supabase.from("published_projects").select("title,description").limit(100),
      supabase.from("schedules").select("name,description").eq("status", "published").limit(100),
      supabase.from("announcements").select("title,message").eq("status", "published").limit(100),
    ]).then(([projects, schedules, announcements]) => {
      if (!active) return;
      const dynamic: SearchResult[] = [
        ...((projects.data ?? []).map((item) => ({
          title: item.title,
          description: item.description,
          href: "/projects",
          type: "Project",
        }))),
        ...((schedules.data ?? []).map((item) => ({
          title: item.name,
          description: item.description ?? "",
          href: "/schedule",
          type: "Event",
        }))),
        ...((announcements.data ?? []).map((item) => ({
          title: item.title,
          description: item.message,
          href: "/",
          type: "Announcement",
        }))),
      ].filter((item) => `${item.title} ${item.description}`.toLowerCase().includes(term));
      setResults([...staticResults, ...dynamic]);
    });
    return () => { active = false; };
  }, [params]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = query.trim();
    setParams(next ? { q: next } : {});
  }

  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">SITE SEARCH</span>
        <h1>Find it here.</h1>
      </div>
      <form className="form-card" onSubmit={submit}>
        <label>
          <span className="search-label">
            <Search size={17} aria-hidden="true" />
            <span>Search</span>
          </span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Projects, events, announcements…"
          />
        </label>
      </form>
      {searched && (
        <div className="resource-grid">
          {results.map((result) => (
            <Link className="resource-link-card" to={result.href} key={`${result.type}-${result.title}`}>
              <span>{result.type.toUpperCase()}</span>
              <h2>{result.title}</h2>
              <p>{result.description}</p>
              <span className="resource-card-link">Open <ArrowRight size={15} /></span>
            </Link>
          ))}
          {!results.length && <p className="setup-note">No public results matched that search.</p>}
        </div>
      )}
    </Page>
  );
}

export function NotFoundPage() {
  return (
    <Page>
      <div className="success">
        <span>404 / NOT FOUND</span>
        <h1>This route is outside the club.</h1>
        <p>The page may have moved or never existed.</p>
        <Link className="button primary" to="/">Back home</Link>
      </div>
    </Page>
  );
}
