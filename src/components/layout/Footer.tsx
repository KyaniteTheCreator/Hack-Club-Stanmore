import { ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { shortLogoImage } from "../../data/community";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-grid">
        <div>
          <img src={shortLogoImage} alt="Hack Club Stanmore" />
          <p>
            A student-led creative coding community at Avanti House Secondary
            School.
          </p>
        </div>
        <div>
          <b>Explore</b>
          <Link to="/schedule">Schedule</Link>
          <Link to="/projects">Projects</Link>
          <Link to="/leaderboard">Leaderboard</Link>
        </div>
        <div>
          <b>Club</b>
          <Link to="/about">Who we are</Link>
          <Link to="/resources">Member resources</Link>
          <Link to="/sponsors">Partners</Link>
        </div>
        <div>
          <b>Connect</b>
          <Link to="/contact">Contact</Link>
          <Link to="/join">Apply to join</Link>
          <a href="https://hackclub.com" target="_blank" rel="noreferrer">
            Hack Club <ExternalLink size={12} />
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Hack Club Stanmore</span>
        <span>BUILD · BREAK · LEARN</span>
        <Link className="button primary" to="/admin">
          Admin dashboard
        </Link>
      </div>
    </footer>
  );
}
