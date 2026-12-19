import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Menu, Moon, Search, Sun, X } from "lucide-react";
import { shortLogoImage } from "../../data/community";
import { useTheme } from "../../lib/useTheme";

export function Header() {
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (!open) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const closeMenu = () => setOpen(false);
  const toggleMenu = () => setOpen((current) => !current);

  return (
    <header className="header">
      <div className="nav-shell">
        <Link className="brand" to="/" onClick={closeMenu}>
          <img src={shortLogoImage} alt="Hack Club Stanmore" />
        </Link>

        <nav className={open ? "nav-links open" : "nav-links"}>
          <Link to="/schedule" onClick={closeMenu}>
            Schedule
          </Link>
          <Link to="/projects" onClick={closeMenu}>
            Projects
          </Link>
          <Link to="/leaderboard" onClick={closeMenu}>
            Leaderboard
          </Link>
          <Link to="/about" onClick={closeMenu}>
            About
          </Link>
          <Link to="/members" onClick={closeMenu}>
            Members Hub
          </Link>
          <Link to="/join" className="nav-join" onClick={closeMenu}>
            Join the club <ArrowRight size={16} />
          </Link>
        </nav>

        <div className="header-actions">
          <Link className="icon-button" to="/search" aria-label="Search website">
            <Search size={18} />
          </Link>
          <button
            className="icon-button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            className="icon-button mobile-menu-button"
            onClick={toggleMenu}
            aria-label="Toggle navigation"
            aria-expanded={open}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
