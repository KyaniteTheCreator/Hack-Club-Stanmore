import { ArrowRight } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { createSlug } from "../data/community";
import { projectPath, usePublishedProjects } from "../lib/publicContent";

export function ProjectsPage() {
  const galleryProjects = usePublishedProjects();

  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">COMMUNITY GALLERY</span>
        <h1>Things we shipped.</h1>
        <p>
          Student work across web, games, hardware, and creative technology.
        </p>
      </div>

      <div className="button-row project-actions">
        <Link className="button primary" to="/submit-project">
          Submit a project <ArrowRight size={18} />
        </Link>
      </div>

      <div className="project-grid large">
        {galleryProjects.map((project, index) => (
          <Link
            className="project-card"
            to={projectPath(project)}
            key={`${project.title}-${index}`}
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
    </Page>
  );
}

export function ProjectDetailPage() {
  const { slug } = useParams();
  const projects = usePublishedProjects();
  const project = projects.find(
    (item) => createSlug(item.title) === slug,
  );

  if (!project) {
    return (
      <Page>
        <div className="page-hero">
          <span className="kicker">PROJECTS</span>
          <h1>Project not found.</h1>
          <Link className="button secondary" to="/projects">
            Back to projects
          </Link>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="page-hero">
        <span className="kicker">{project.category}</span>
        <h1>{project.title}</h1>
        <p>{project.description || `Created by ${project.creator}.`}</p>
      </div>
      <div className="project-detail">
        <div className="project-detail-gallery">
          <img src={project.image} alt={`${project.title} cover`} />
          {project.additionalImages?.map((image, index) => (
            <img
              src={image}
              alt={`${project.title} image ${index + 1}`}
              key={`${image}-${index}`}
            />
          ))}
        </div>
        <Link className="button primary" to="/submit-project">
          Submit your own project <ArrowRight size={18} />
        </Link>
      </div>
    </Page>
  );
}
