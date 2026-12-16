import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, ImagePlus, LogOut, Save, Trash2 } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { supabase } from "../lib/supabase";

type ApplicationStatus = "pending" | "reviewing" | "accepted" | "rejected";
type ProjectStatus = "pending" | "approved" | "rejected" | "archived";

interface ApplicationSummary {
  id: string;
  status: ApplicationStatus;
  club_role: string | null;
  submitted_at: string;
}

interface MemberProject {
  id: string;
  project_name: string;
  creator_name: string;
  description: string;
  cover_image_url: string | null;
  additional_images: string[];
  technologies: string | null;
  github_url: string | null;
  live_url: string | null;
  review_status: ProjectStatus;
  submitted_at: string;
}

interface ProjectForm {
  project_name: string;
  creator_name: string;
  description: string;
  cover_image_url: string;
  additional_images: string[];
  technologies: string;
  github_url: string;
  live_url: string;
}

const imageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const maximumImageSize = 5 * 1024 * 1024;
const projectFields =
  "id, project_name, creator_name, description, cover_image_url, additional_images, technologies, github_url, live_url, review_status, submitted_at";

function imageUrls(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function projectForm(project: MemberProject): ProjectForm {
  return {
    project_name: project.project_name,
    creator_name: project.creator_name,
    description: project.description,
    cover_image_url: project.cover_image_url ?? "",
    additional_images: project.additional_images,
    technologies: project.technologies ?? "",
    github_url: project.github_url ?? "",
    live_url: project.live_url ?? "",
  };
}

export function MemberAccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [mode, setMode] = useState<"sign_in" | "sign_up">("sign_in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [notice, setNotice] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [profileDisabled, setProfileDisabled] = useState(false);
  const [applications, setApplications] = useState<ApplicationSummary[]>([]);
  const [projects, setProjects] = useState<MemberProject[]>([]);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState<ProjectForm>({
    project_name: "",
    creator_name: "",
    description: "",
    cover_image_url: "",
    additional_images: [],
    technologies: "",
    github_url: "",
    live_url: "",
  });
  const [createCoverFile, setCreateCoverFile] = useState<File | null>(null);
  const [createImageFiles, setCreateImageFiles] = useState<File[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ProjectForm | null>(null);
  const [editCoverFile, setEditCoverFile] = useState<File | null>(null);
  const [editImageFiles, setEditImageFiles] = useState<File[]>([]);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;
    void supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return;
        if (sessionError) setAuthError(sessionError.message);
        setUser(data.session?.user ?? null);
        setAuthReady(true);
      })
      .catch((sessionError: unknown) => {
        if (!active) return;
        setAuthError(
          sessionError instanceof Error
            ? sessionError.message
            : "Unable to check your sign-in status.",
        );
        setAuthReady(true);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
      setAuthError("");
      setNotice("");
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user || !supabase) {
      setApplications([]);
      setProjects([]);
      setProfileDisabled(false);
      return;
    }

    let active = true;
    setLoading(true);
    void (async () => {
      try {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("disabled")
          .eq("id", user.id)
          .single();
        if (profileError) throw profileError;
        if (profile.disabled) {
          setProfileDisabled(true);
          setApplications([]);
          setProjects([]);
          return;
        }

        const [applicationResult, projectResult] = await Promise.all([
          user.email
            ? supabase
                .from("joining_applications")
                .select("id, status, club_role, submitted_at")
                .order("submitted_at", { ascending: false })
            : Promise.resolve({ data: [], error: null }),
          supabase
            .from("project_submissions")
            .select(projectFields)
            .eq("owner_id", user.id)
            .order("submitted_at", { ascending: false }),
        ]);
        if (applicationResult.error) throw applicationResult.error;
        if (projectResult.error) throw projectResult.error;
        if (!active) return;
        setProfileDisabled(false);
        setApplications((applicationResult.data ?? []) as ApplicationSummary[]);
        setProjects(
          (projectResult.data ?? []).map((project) => ({
            ...project,
            additional_images: imageUrls(project.additional_images),
          })) as MemberProject[],
        );
        setError("");
      } catch (loadError: unknown) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load your account.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setAuthBusy(true);
    setAuthError("");
    setNotice("");
    try {
      if (mode === "sign_in") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name.trim() } },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setNotice("Check your email to confirm your account, then sign in.");
        }
      }
    } catch (signInError: unknown) {
      setAuthError(
        signInError instanceof Error
          ? signInError.message
          : "Unable to sign in or create your account.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setAuthError(signOutError.message);
  }

  function validateFiles(files: File[]) {
    return files.find(
      (file) => !imageTypes.has(file.type) || file.size > maximumImageSize,
    );
  }

  async function uploadImage(
    file: File,
    userId: string,
    projectId: string,
  ): Promise<{ path: string; url: string }> {
    if (!supabase) throw new Error("Supabase is not configured.");
    const path = `${userId}/${projectId}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
    const { error: uploadError } = await supabase.storage
      .from("project-images")
      .upload(path, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });
    if (uploadError) throw uploadError;
    return {
      path,
      url: supabase.storage.from("project-images").getPublicUrl(path).data
        .publicUrl,
    };
  }

  async function addProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user) return;
    const invalidFile = validateFiles([
      ...(createCoverFile ? [createCoverFile] : []),
      ...createImageFiles,
    ]);
    if (invalidFile) {
      setError("Images must be JPG, PNG, WebP, or GIF files no larger than 5 MB.");
      return;
    }
    setCreating(true);
    setError("");
    const uploadedPaths: string[] = [];
    let projectId: string | null = null;
    try {
      const { data, error: insertError } = await supabase
        .from("project_submissions")
        .insert({
          owner_id: user.id,
          project_name: createForm.project_name.trim(),
          creator_name: createForm.creator_name.trim(),
          description: createForm.description.trim(),
          technologies: createForm.technologies.trim() || null,
          github_url: createForm.github_url.trim() || null,
          live_url: createForm.live_url.trim() || null,
          review_status: "pending",
        })
        .select("id")
        .single();
      if (insertError) throw insertError;
      const createdProjectId = data.id;
      projectId = createdProjectId;

      let coverImageUrl = createForm.cover_image_url.trim() || null;
      if (createCoverFile) {
        const uploaded = await uploadImage(
          createCoverFile,
          user.id,
          createdProjectId,
        );
        uploadedPaths.push(uploaded.path);
        coverImageUrl = uploaded.url;
      }
      const additionalImages = [...createForm.additional_images];
      for (const file of createImageFiles) {
        const uploaded = await uploadImage(file, user.id, createdProjectId);
        uploadedPaths.push(uploaded.path);
        additionalImages.push(uploaded.url);
      }
      const { error: imageUpdateError } = await supabase
        .from("project_submissions")
        .update({
          cover_image_url: coverImageUrl,
          additional_images: additionalImages,
        })
        .eq("id", createdProjectId)
        .eq("owner_id", user.id);
      if (imageUpdateError) throw imageUpdateError;

      const { data: created, error: loadError } = await supabase
        .from("project_submissions")
        .select(projectFields)
        .eq("id", createdProjectId)
        .single();
      if (loadError) throw loadError;
      setProjects((current) => [
        {
          ...created,
          additional_images: imageUrls(created.additional_images),
        } as MemberProject,
        ...current,
      ]);
      setCreateForm({
        project_name: "",
        creator_name: "",
        description: "",
        cover_image_url: "",
        additional_images: [],
        technologies: "",
        github_url: "",
        live_url: "",
      });
      setCreateCoverFile(null);
      setCreateImageFiles([]);
      setNotice("Project submitted for review.");
    } catch (addError: unknown) {
      let message =
        addError instanceof Error
          ? addError.message
          : "Unable to submit project.";
      if (projectId && uploadedPaths.length) {
        const { error: cleanupError } = await supabase.storage
          .from("project-images")
          .remove(uploadedPaths);
        if (cleanupError) {
          message += ` Uploaded images could not be cleaned up: ${cleanupError.message}`;
        }
      }
      setError(message);
      if (projectId) {
        const { data: created } = await supabase
          .from("project_submissions")
          .select(projectFields)
          .eq("id", projectId)
          .single();
        if (created) {
          setProjects((current) => [
            {
              ...created,
              additional_images: imageUrls(created.additional_images),
            } as MemberProject,
            ...current,
          ]);
        }
      }
    } finally {
      setCreating(false);
    }
  }

  async function saveProject(
    event: FormEvent<HTMLFormElement>,
    project: MemberProject,
  ) {
    event.preventDefault();
    if (!supabase || !user || !editForm) return;
    const invalidFile = validateFiles([
      ...(editCoverFile ? [editCoverFile] : []),
      ...editImageFiles,
    ]);
    if (invalidFile) {
      setError("Images must be JPG, PNG, WebP, or GIF files no larger than 5 MB.");
      return;
    }
    setCreating(true);
    setError("");
    const uploadedPaths: string[] = [];
    let projectUpdated = false;
    try {
      let coverImageUrl = editForm.cover_image_url.trim() || null;
      if (editCoverFile) {
        const uploaded = await uploadImage(editCoverFile, user.id, project.id);
        uploadedPaths.push(uploaded.path);
        coverImageUrl = uploaded.url;
      }
      const additionalImages = [...editForm.additional_images];
      for (const file of editImageFiles) {
        const uploaded = await uploadImage(file, user.id, project.id);
        uploadedPaths.push(uploaded.path);
        additionalImages.push(uploaded.url);
      }

      const { data, error: updateError } = await supabase
        .from("project_submissions")
        .update({
          project_name: editForm.project_name.trim(),
          creator_name: editForm.creator_name.trim(),
          description: editForm.description.trim(),
          cover_image_url: coverImageUrl,
          additional_images: additionalImages,
          technologies: editForm.technologies.trim() || null,
          github_url: editForm.github_url.trim() || null,
          live_url: editForm.live_url.trim() || null,
        })
        .eq("id", project.id)
        .eq("owner_id", user.id)
        .select(projectFields)
        .single();
      if (updateError) throw updateError;
      projectUpdated = true;
      const updatedProject = {
        ...data,
        additional_images: imageUrls(data.additional_images),
      } as MemberProject;
      setProjects((current) =>
        current.map((item) =>
          item.id === project.id ? updatedProject : item,
        ),
      );
      setEditingId(null);
      setEditForm(null);
      setEditCoverFile(null);
      setEditImageFiles([]);
      setNotice(
        updatedProject.review_status === "pending"
          ? "Project changes saved and sent for review."
          : "Project changes saved.",
      );
    } catch (saveError: unknown) {
      let message =
        saveError instanceof Error
          ? saveError.message
          : "Unable to save project changes.";
      if (!projectUpdated && uploadedPaths.length) {
        const { error: cleanupError } = await supabase.storage
          .from("project-images")
          .remove(uploadedPaths);
        if (cleanupError) {
          message += ` Uploaded images could not be cleaned up: ${cleanupError.message}`;
        }
      }
      setError(message);
    } finally {
      setCreating(false);
    }
  }

  if (!authReady) {
    return <Page><p className="admin-loading" role="status">Checking your account…</p></Page>;
  }

  if (!user) {
    return (
      <Page>
        <div className="account-auth">
          <span className="kicker">MEMBER ACCOUNT</span>
          <h1>{mode === "sign_in" ? "Welcome back." : "Create your account."}</h1>
          <p>Sign in to track applications and manage your projects.</p>
          {authError && <div className="form-error" role="alert">{authError}</div>}
          {notice && <div className="success-note" role="status">{notice}</div>}
          {!supabase && (
            <div className="form-error" role="alert">
              Supabase authentication is not configured for this site.
            </div>
          )}
          <form className="form-card" onSubmit={submitAuth}>
            {mode === "sign_up" && (
              <label>
                Your name
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete={mode === "sign_in" ? "current-password" : "new-password"}
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button
              className="button primary"
              disabled={!supabase || authBusy}
            >
              {authBusy
                ? "Please wait…"
                : mode === "sign_in"
                  ? "Sign in"
                  : "Create account"}{" "}
              <ArrowRight size={18} />
            </button>
          </form>
          <button
            className="account-mode-button"
            type="button"
            onClick={() => {
              setMode((current) =>
                current === "sign_in" ? "sign_up" : "sign_in",
              );
              setAuthError("");
              setNotice("");
            }}
          >
            {mode === "sign_in"
              ? "Need an account? Sign up"
              : "Already have an account? Sign in"}
          </button>
        </div>
      </Page>
    );
  }

  if (loading) {
    return <Page><p className="admin-loading" role="status">Loading your account…</p></Page>;
  }

  if (profileDisabled) {
    return (
      <Page>
        <div className="account-auth">
          <h1>Account disabled.</h1>
          <p>Contact a site administrator if you think this is a mistake.</p>
          <button className="button secondary" onClick={() => void signOut()}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </Page>
    );
  }

  return (
    <Page className="member-dashboard">
      <div className="member-dashboard-heading">
        <div>
          <span className="kicker">MEMBER ACCOUNT</span>
          <h1>Your workspace.</h1>
          <p>Signed in as {user.email}</p>
        </div>
        <button className="button secondary" onClick={() => void signOut()}>
          <LogOut size={16} /> Sign out
        </button>
      </div>

      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status">{notice}</div>}

      <section className="member-section">
        <div className="section-heading">
          <div>
            <span className="kicker">APPLICATIONS</span>
            <h2>Application status</h2>
          </div>
        </div>
        {applications.length === 0 ? (
          <p className="account-empty">
            No applications were found for this account email. If you applied
            with another email, sign in with that address.
          </p>
        ) : (
          <div className="member-record-list">
            {applications.map((application) => (
              <article className="member-record" key={application.id}>
                <span className={`admin-status ${application.status}`}>
                  {application.status}
                </span>
                <time>
                  Submitted {new Date(application.submitted_at).toLocaleDateString()}
                </time>
                {application.club_role && (
                  <p>Assigned club role: {application.club_role}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="member-section">
        <div className="section-heading">
          <div>
            <span className="kicker">PROJECTS</span>
            <h2>Your projects</h2>
          </div>
          <Link className="button secondary compact-button" to="/projects">
            View gallery
          </Link>
        </div>
        {projects.length === 0 ? (
          <p className="account-empty">You haven’t submitted a project yet.</p>
        ) : (
          <div className="member-record-list">
            {projects.map((project) => (
              <article className="member-record" key={project.id}>
                <div>
                  <span className={`admin-status ${project.review_status}`}>
                    {project.review_status}
                  </span>
                  <h3>{project.project_name}</h3>
                  <p>{project.description}</p>
                </div>
                {editingId === project.id && editForm ? (
                  <form
                    className="member-project-form"
                    onSubmit={(event) => void saveProject(event, project)}
                  >
                    <label>
                      Project name
                      <input
                        value={editForm.project_name}
                        onChange={(event) =>
                          setEditForm({ ...editForm, project_name: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label>
                      Creator name
                      <input
                        value={editForm.creator_name}
                        onChange={(event) =>
                          setEditForm({ ...editForm, creator_name: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label className="member-project-wide">
                      Description
                      <textarea
                        rows={3}
                        value={editForm.description}
                        onChange={(event) =>
                          setEditForm({ ...editForm, description: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label>
                      Technologies
                      <input
                        value={editForm.technologies}
                        onChange={(event) =>
                          setEditForm({ ...editForm, technologies: event.target.value })
                        }
                      />
                    </label>
                    <label>
                      GitHub URL
                      <input
                        type="url"
                        value={editForm.github_url}
                        onChange={(event) =>
                          setEditForm({ ...editForm, github_url: event.target.value })
                        }
                      />
                    </label>
                    <label>
                      Live project URL
                      <input
                        type="url"
                        value={editForm.live_url}
                        onChange={(event) =>
                          setEditForm({ ...editForm, live_url: event.target.value })
                        }
                      />
                    </label>
                    <label className="member-project-wide">
                      Cover image URL
                      <input
                        type="url"
                        value={editForm.cover_image_url}
                        onChange={(event) =>
                          setEditForm({
                            ...editForm,
                            cover_image_url: event.target.value,
                          })
                        }
                      />
                    </label>
                    <label className="member-project-wide member-image-upload">
                      <span><ImagePlus size={16} /> Upload cover image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={(event) => {
                          const file = event.target.files?.[0] ?? null;
                          if (file && validateFiles([file])) {
                            setError("Choose a supported image under 5 MB.");
                          } else {
                            setEditCoverFile(file);
                          }
                        }}
                      />
                    </label>
                    <label className="member-project-wide member-image-upload">
                      <span><ImagePlus size={16} /> Add photos</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        multiple
                        onChange={(event) => {
                          const files = Array.from(event.target.files ?? []);
                          if (validateFiles(files)) {
                            setError("Choose supported images under 5 MB each.");
                          } else {
                            setEditImageFiles((current) => [...current, ...files]);
                          }
                        }}
                      />
                      <small>JPG, PNG, WebP, or GIF; up to 5 MB each.</small>
                    </label>
                    {editForm.additional_images.length > 0 && (
                      <div className="member-image-list member-project-wide">
                        {editForm.additional_images.map((url, index) => (
                          <div key={`${url}-${index}`}>
                            <img src={url} alt={`${project.project_name} image ${index + 1}`} />
                            <button
                              className="button secondary compact-button"
                              type="button"
                              onClick={() =>
                                setEditForm({
                                  ...editForm,
                                  additional_images:
                                    editForm.additional_images.filter(
                                      (_, imageIndex) => imageIndex !== index,
                                    ),
                                })
                              }
                            >
                              <Trash2 size={14} /> Remove photo
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {(editCoverFile || editImageFiles.length > 0) && (
                      <p className="member-project-wide">
                        {editCoverFile?.name}
                        {editImageFiles.length > 0 &&
                          ` · ${editImageFiles.length} photo(s) selected`}
                      </p>
                    )}
                    <div className="admin-record-actions member-project-wide">
                      <button
                        className="button primary compact-button"
                        disabled={creating}
                      >
                        <Save size={15} />
                        {creating ? "Saving…" : "Save changes"}
                      </button>
                      <button
                        className="button secondary compact-button"
                        type="button"
                        disabled={creating}
                        onClick={() => {
                          setEditingId(null);
                          setEditForm(null);
                          setEditCoverFile(null);
                          setEditImageFiles([]);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    className="button secondary compact-button"
                    type="button"
                    onClick={() => {
                      setEditingId(project.id);
                      setEditForm(projectForm(project));
                      setEditCoverFile(null);
                      setEditImageFiles([]);
                      setError("");
                    }}
                  >
                    Edit project
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="member-section">
        <div className="section-heading">
          <div>
            <span className="kicker">SHARE A BUILD</span>
            <h2>Add a project</h2>
          </div>
        </div>
        <form className="member-project-form" onSubmit={addProject}>
          <label>
            Project name
            <input
              value={createForm.project_name}
              onChange={(event) =>
                setCreateForm({ ...createForm, project_name: event.target.value })
              }
              required
            />
          </label>
          <label>
            Creator name
            <input
              value={createForm.creator_name}
              onChange={(event) =>
                setCreateForm({ ...createForm, creator_name: event.target.value })
              }
              required
            />
          </label>
          <label className="member-project-wide">
            Description
            <textarea
              rows={4}
              value={createForm.description}
              onChange={(event) =>
                setCreateForm({ ...createForm, description: event.target.value })
              }
              required
            />
          </label>
          <label>
            Technologies
            <input
              value={createForm.technologies}
              onChange={(event) =>
                setCreateForm({ ...createForm, technologies: event.target.value })
              }
            />
          </label>
          <label>
            GitHub URL
            <input
              type="url"
              value={createForm.github_url}
              onChange={(event) =>
                setCreateForm({ ...createForm, github_url: event.target.value })
              }
            />
          </label>
          <label>
            Live project URL
            <input
              type="url"
              value={createForm.live_url}
              onChange={(event) =>
                setCreateForm({ ...createForm, live_url: event.target.value })
              }
            />
          </label>
          <label className="member-project-wide">
            Cover image URL
            <input
              type="url"
              value={createForm.cover_image_url}
              onChange={(event) =>
                setCreateForm({
                  ...createForm,
                  cover_image_url: event.target.value,
                })
              }
            />
          </label>
          <label className="member-project-wide member-image-upload">
            <span><ImagePlus size={16} /> Upload cover image</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                if (file && validateFiles([file])) {
                  setError("Choose a supported image under 5 MB.");
                } else {
                  setCreateCoverFile(file);
                }
              }}
            />
          </label>
          <label className="member-project-wide member-image-upload">
            <span><ImagePlus size={16} /> Add photos</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                if (validateFiles(files)) {
                  setError("Choose supported images under 5 MB each.");
                } else {
                  setCreateImageFiles((current) => [...current, ...files]);
                }
              }}
            />
            <small>JPG, PNG, WebP, or GIF; up to 5 MB each.</small>
          </label>
          {(createCoverFile || createImageFiles.length > 0) && (
            <p className="member-project-wide">
              {createCoverFile?.name}
              {createImageFiles.length > 0 &&
                ` · ${createImageFiles.length} photo(s) selected`}
            </p>
          )}
          <div className="member-project-wide">
            <button className="button primary" disabled={creating}>
              {creating ? "Submitting…" : "Submit for review"}{" "}
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </section>
    </Page>
  );
}
