import { FormEvent, useState } from "react";
import { ArrowRight, ExternalLink, LockKeyhole } from "lucide-react";
import { Page } from "../components/ui/Page";
import { supabase } from "../lib/supabase";

interface MemberResource {
  id: string;
  title: string;
  description: string | null;
  url: string | null;
  category: string | null;
  icon: string | null;
  destination_url?: string | null;
}

export function MembersHubPage() {
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [resources, setResources] = useState<MemberResource[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function unlock(event: FormEvent) {
    event.preventDefault();
    if (!supabase) {
      setError("The Members Hub is not configured.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data, error: verifyError } = await supabase.functions.invoke("member-hub", {
        body: { action: "verify", code },
      });
      if (verifyError) throw verifyError;
      if (!data?.token) throw new Error(data?.error ?? "That access code was not accepted.");
      setToken(data.token);
      const { data: resourceData, error: resourceError } = await supabase.rpc("get_member_resources", {
        p_token: data.token,
      });
      if (resourceError) throw resourceError;
      setResources((resourceData ?? []) as MemberResource[]);
      setCode("");
    } catch (unlockError) {
      setError(unlockError instanceof Error ? unlockError.message : "Unable to unlock the Members Hub.");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <Page>
        <div className="form-layout">
          <div className="form-intro">
            <span className="kicker">MEMBERS HUB</span>
            <h1>For the club only.</h1>
            <p>Enter the shared access code issued by club administrators.</p>
          </div>
          <form className="form-card" onSubmit={unlock}>
            <label>
              Shared access code
              <input type="password" autoComplete="current-password" value={code} onChange={(event) => setCode(event.target.value)} required />
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button primary" disabled={loading}>
              <LockKeyhole size={17} /> {loading ? "Checking…" : "Unlock resources"}
            </button>
          </form>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">MEMBERS HUB</span>
        <h1>Club resources.</h1>
        <p>Curated guides and tools for Hack Club Stanmore members.</p>
      </div>
      <div className="resource-grid">
        {resources.map((resource) => {
          const destination = resource.destination_url ?? resource.url;
          if (!destination) return null;
          return (
            <a className="resource-link-card" href={destination} target="_blank" rel="noreferrer" key={resource.id}>
              {resource.category && <span>{resource.category}</span>}
              <h2>{resource.title}</h2>
              {resource.description && <p>{resource.description}</p>}
              <span className="resource-card-link">Open external resource <ExternalLink size={15} /></span>
            </a>
          );
        })}
        {!resources.length && <p className="setup-note">No member resources are currently available.</p>}
      </div>
    </Page>
  );
}
