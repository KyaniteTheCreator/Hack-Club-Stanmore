import { FormEvent, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { submitForm } from "../lib/forms";

export function JoinPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    const form = new FormData(event.currentTarget);
    try {
      await submitForm(
        "joining_applications",
        Object.fromEntries(form.entries()),
      );
      setSent(true);
    } catch (submissionError) {
      setError(
        submissionError instanceof Error &&
          submissionError.message === "Service not configured"
          ? "Applications need Supabase configuration before they can be submitted."
          : "Submission failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <Page>
        <div className="success">
          <Check size={38} />
          <span>APPLICATION RECEIVED</span>
          <h1>You’re on the list.</h1>
          <p>We’ll be in touch after reviewing your application.</p>
          <button className="button primary" onClick={() => navigate("/")}>
            Back home
          </button>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="form-layout">
        <div className="form-intro">
          <span className="kicker">JOIN US</span>
          <h1>Build with us.</h1>
          <p>
            Tell us a little about yourself. Experience matters less than
            curiosity.
          </p>
        </div>

        <form className="form-card" onSubmit={handleSubmit}>
          <div className="field-grid">
            <label>
              Full name
              <input name="applicant_name" required />
            </label>
            <label>
              Email
              <input name="email" type="email" required />
            </label>
          </div>
          <label>
            Year group
            <select name="year_group" required>
              <option value="">Select year</option>
              <option>Year 7</option>
              <option>Year 8</option>
              <option>Year 9</option>
              <option>Year 10</option>
              <option>Year 11</option>
            </select>
          </label>
          <label>
            What interests you?
            <textarea name="interests" required rows={3} />
          </label>
          <label>
            Previous experience
            <textarea name="previous_experience" rows={3} />
          </label>
          <label>
            Why do you want to join?
            <textarea name="motivation" required rows={4} />
          </label>
          {error && <div className="form-error">{error}</div>}
          <button className="button primary" disabled={loading}>
            {loading ? "Submitting…" : "Submit application"}{" "}
            <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </Page>
  );
}

export function ProjectSubmissionPage() {
  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">SHIP A PROJECT</span>
        <h1>Show us what you made.</h1>
        <p>
          Sign in to submit a project, track its review, and manage its details
          and photos.
        </p>
        <Link className="button primary" to="/account">
          Go to member account <ArrowRight size={18} />
        </Link>
      </div>
    </Page>
  );
}

export function ContactPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      await submitForm("contact_messages", Object.fromEntries(form.entries()));
      setSent(true);
    } catch (submissionError) {
      setError(
        submissionError instanceof Error &&
          submissionError.message === "Service not configured"
          ? "Contact submissions need Supabase configuration before they can be sent."
          : "Submission failed.",
      );
    }
  }

  return (
    <Page>
      <div className="form-layout">
        <div className="form-intro">
          <span className="kicker">CONTACT</span>
          <h1>Let’s talk.</h1>
          <p>Questions, partnerships, or media enquiries.</p>
        </div>

        {sent ? (
          <div className="success compact">
            <Check />
            <h2>Message ready.</h2>
            <p>We received your request.</p>
          </div>
        ) : (
          <form className="form-card" onSubmit={handleSubmit}>
            <label>
              Name
              <input name="name" required />
            </label>
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <label>
              Message
              <textarea name="message" required rows={6} />
            </label>
            {error && <div className="form-error">{error}</div>}
            <button className="button primary">
              Send message <ArrowRight size={18} />
            </button>
          </form>
        )}
      </div>
    </Page>
  );
}
