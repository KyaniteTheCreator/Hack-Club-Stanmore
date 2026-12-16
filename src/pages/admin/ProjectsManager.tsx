import { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  Image,
  ImagePlus,
  Pencil,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type ReviewStatus = "pending" | "approved" | "rejected" | "archived";

interface ProjectSubmission {
  id: string;
  owner_id: string | null;
  project_name: string;
  creator_name: string;
  description: string;
  cover_image_url: string | null;
  additional_images: string[];
  video_urls: unknown;
  technologies: string | null;
  github_url: string | null;
  live_url: string | null;
  review_status: ReviewStatus;
  submitted_at: string;
}

interface ProjectEditForm {
  owner_id: string;
  project_name: string;
  creator_name: string;
  description: string;
  cover_image_url: string;
  additional_images: string[];
  technologies: string;
  github_url: string;
  live_url: string;
}

const allowedImageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const maxImageSize = 5 * 1024 * 1024;
const projectSubmissionFields =
  "id, owner_id, project_name, creator_name, description, cover_image_url, additional_images, video_urls, technologies, github_url, live_url, review_status, submitted_at";

interface ProjectOwner {
  id: string;
  email: string;
  real_name: string;
}

interface OwnerListResponse {
  users?: ProjectOwner[];
  error?: string;
}

function normalizeImageUrls(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function ProjectsManager({
  canAssignOwners,
}: {
  canAssignOwners: boolean;
}) {
  const [submissions, setSubmissions] = useState<ProjectSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<"all" | ReviewStatus>("pending");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ProjectEditForm | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [owners, setOwners] = useState<ProjectOwner[]>([]);

  async function loadSubmissions() {
    if (!supabase) {
      setLoading(false);
      setError("Supabase is not configured.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: loadError } = await supabase
        .from("project_submissions")
        .select(projectSubmissionFields)
        .order("submitted_at", { ascending: false });
      if (loadError) throw loadError;
      setSubmissions(
        (data ?? []).map((submission) => ({
          ...submission,
          additional_images: normalizeImageUrls(submission.additional_images),
        })) as ProjectSubmission[],
      );
      setError("");
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load project submissions.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void (async () => {
      await loadSubmissions();
      if (canAssignOwners) await loadOwners();
    })();
  }, [canAssignOwners]);

  async function loadOwners() {
    if (!supabase) return;
    try {
      const { data, error: invokeError } =
        await supabase.functions.invoke<OwnerListResponse>("manage-users", {
          body: { action: "list" },
        });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setOwners(data?.users ?? []);
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load account list for project ownership.",
      );
    }
  }

  function startEditing(submission: ProjectSubmission) {
    setEditingId(submission.id);
    setEditForm({
      owner_id: submission.owner_id ?? "",
      project_name: submission.project_name,
      creator_name: submission.creator_name,
      description: submission.description,
      cover_image_url: submission.cover_image_url ?? "",
      additional_images: submission.additional_images,
      technologies: submission.technologies ?? "",
      github_url: submission.github_url ?? "",
      live_url: submission.live_url ?? "",
    });
    setImageFiles([]);
    setCoverImageFile(null);
    setError("");
  }

  function selectCoverImage(file: File | undefined) {
    if (!file) return;
    if (!allowedImageTypes.has(file.type) || file.size > maxImageSize) {
      setError(
        "Cover images must be JPG, PNG, WebP, or GIF files no larger than 5 MB.",
      );
      return;
    }
    setCoverImageFile(file);
    setError("");
  }

  function selectImages(fileList: FileList | null) {
    const files = Array.from(fileList ?? []);
    const invalidFile = files.find(
      (file) => !allowedImageTypes.has(file.type) || file.size > maxImageSize,
    );
    if (invalidFile) {
      setError(
        "Images must be JPG, PNG, WebP, or GIF files no larger than 5 MB each.",
      );
      return;
    }
    setImageFiles((current) => [...current, ...files]);
    setError("");
  }

  async function saveProjectDetails(submission: ProjectSubmission) {
    if (!supabase || !editForm) return;
    if (
      !editForm.project_name.trim() ||
      !editForm.creator_name.trim() ||
      !editForm.description.trim()
    ) {
      setError("Project name, creator, and description are required.");
      return;
    }

    setSavingId(submission.id);
    setError("");
    const uploadedPaths: string[] = [];
    let submissionSaved = false;
    try {
      const uploadedUrls: string[] = [];
      let coverImageUrl = editForm.cover_image_url.trim() || null;
      if (coverImageFile) {
        const path = `${submission.id}/${crypto.randomUUID()}.${coverImageFile.type.split("/")[1]}`;
        const { error: uploadError } = await supabase.storage
          .from("project-images")
          .upload(path, coverImageFile, {
            cacheControl: "3600",
            contentType: coverImageFile.type,
            upsert: false,
          });
        if (uploadError) throw uploadError;
        uploadedPaths.push(path);
        coverImageUrl = supabase.storage
          .from("project-images")
          .getPublicUrl(path).data.publicUrl;
      }

      for (const file of imageFiles) {
        const path = `${submission.id}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
        const { error: uploadError } = await supabase.storage
          .from("project-images")
          .upload(path, file, {
            cacheControl: "3600",
            contentType: file.type,
            upsert: false,
          });
        if (uploadError) throw uploadError;
        uploadedPaths.push(path);
        uploadedUrls.push(
          supabase.storage.from("project-images").getPublicUrl(path).data
            .publicUrl,
        );
      }

      const values = {
        owner_id: editForm.owner_id || null,
        project_name: editForm.project_name.trim(),
        creator_name: editForm.creator_name.trim(),
        description: editForm.description.trim(),
        cover_image_url: coverImageUrl,
        additional_images: [...editForm.additional_images, ...uploadedUrls],
        technologies: editForm.technologies.trim() || null,
        github_url: editForm.github_url.trim() || null,
        live_url: editForm.live_url.trim() || null,
      };
      const { data, error: updateError } = await supabase
        .from("project_submissions")
        .update(values)
        .eq("id", submission.id)
        .select(projectSubmissionFields)
        .single();
      if (updateError) throw updateError;

      const updatedSubmission = {
        ...data,
        additional_images: normalizeImageUrls(data.additional_images),
      } as ProjectSubmission;
      submissionSaved = true;
      setSubmissions((current) =>
        current.map((item) =>
          item.id === submission.id ? updatedSubmission : item,
        ),
      );
      setEditForm((current) =>
        current
          ? {
              ...current,
              cover_image_url: values.cover_image_url ?? "",
              additional_images: values.additional_images,
            }
          : current,
      );
      setImageFiles([]);
      setCoverImageFile(null);

      if (updatedSubmission.review_status === "approved") {
        const { error: publishError } = await supabase
          .from("published_projects")
          .upsert(
            {
              submission_id: updatedSubmission.id,
              title: updatedSubmission.project_name,
              creator_name: updatedSubmission.creator_name,
              description: updatedSubmission.description,
              cover_image_url: updatedSubmission.cover_image_url,
              additional_images: updatedSubmission.additional_images,
              video_urls: updatedSubmission.video_urls ?? [],
              technologies: updatedSubmission.technologies,
              github_url: updatedSubmission.github_url,
              live_url: updatedSubmission.live_url,
            },
            { onConflict: "submission_id" },
          );
        if (publishError) {
          throw new Error(
            `Submission details were saved, but the live project could not be updated: ${publishError.message}`,
          );
        }
      }

      setEditingId(null);
      setEditForm(null);
    } catch (saveError: unknown) {
      let message =
        saveError instanceof Error
          ? saveError.message
          : "Unable to save project details.";
      if (!submissionSaved && uploadedPaths.length) {
        const { error: cleanupError } = await supabase.storage
          .from("project-images")
          .remove(uploadedPaths);
        if (cleanupError) {
          message += ` Uploaded images could not be cleaned up: ${cleanupError.message}`;
        }
      }
      setError(message);
    } finally {
      setSavingId(null);
    }
  }

  async function review(
    submission: ProjectSubmission,
    status: "approved" | "rejected",
  ) {
    if (!supabase) return;
    setSavingId(submission.id);
    setError("");
    setNotice("");
    try {
      if (status === "approved") {
        const { error: publishError } = await supabase
          .from("published_projects")
          .upsert(
            {
              submission_id: submission.id,
              title: submission.project_name,
              creator_name: submission.creator_name,
              description: submission.description,
              cover_image_url: submission.cover_image_url,
              additional_images: submission.additional_images ?? [],
              video_urls: submission.video_urls ?? [],
              technologies: submission.technologies,
              github_url: submission.github_url,
              live_url: submission.live_url,
            },
            { onConflict: "submission_id" },
          );
        if (publishError) throw publishError;
      } else {
        const { error: unpublishError } = await supabase
          .from("published_projects")
          .delete()
          .eq("submission_id", submission.id);
        if (unpublishError) throw unpublishError;
      }

      const { error: updateError } = await supabase
        .from("project_submissions")
        .update({
          review_status: status,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", submission.id);
      if (updateError) throw updateError;

      setSubmissions((current) =>
        current.map((item) =>
          item.id === submission.id ? { ...item, review_status: status } : item,
        ),
      );
      await sendDecisionEmail(submission.id, status);
    } catch (reviewError: unknown) {
      setError(
        reviewError instanceof Error
          ? reviewError.message
          : "Unable to update this project.",
      );
    } finally {
      setSavingId(null);
    }
  }

  async function sendDecisionEmail(
    id: string,
    status: "approved" | "rejected",
  ) {
    if (!supabase) return;
    setSavingId(id);
    setError("");
    setNotice("");
    try {
      const { error: emailError } =
        await supabase.functions.invoke("send-review-notification", {
          body: { kind: "project", id, status },
        });
      if (emailError) throw emailError;
      setNotice("Decision email sent.");
    } catch (emailError: unknown) {
      setError(
        `Project status was saved, but the decision email failed: ${
          emailError instanceof Error
            ? emailError.message
            : "Unable to send email."
        }`,
      );
    } finally {
      setSavingId(null);
    }
  }

  const visibleSubmissions =
    filter === "all"
      ? submissions
      : submissions.filter((submission) => submission.review_status === filter);
  const pendingCount = submissions.filter(
    (submission) => submission.review_status === "pending",
  ).length;

  return (
    <div className="admin-panel-stack">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">COMMUNITY GALLERY</span>
          <h2>Project review</h2>
          <p>Approve projects to publish them to the public gallery.</p>
        </div>
        <span className="admin-count">{pendingCount} awaiting review</span>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status">{notice}</div>}
      <div className="admin-toolbar">
        <label>
          Show
          <select
            value={filter}
            onChange={(event) =>
              setFilter(
                event.target.value === "all" ||
                  event.target.value === "pending" ||
                  event.target.value === "approved" ||
                  event.target.value === "rejected" ||
                  event.target.value === "archived"
                  ? event.target.value
                  : "pending",
              )
            }
          >
            <option value="pending">Pending</option>
            <option value="all">All submissions</option>
            <option value="approved">Published</option>
            <option value="rejected">Rejected</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <button className="button secondary compact-button" onClick={loadSubmissions}>
          Refresh
        </button>
      </div>
      {loading ? (
        <p className="admin-loading" role="status">Loading projects…</p>
      ) : visibleSubmissions.length === 0 ? (
        <div className="admin-empty">
          <Image size={28} />
          <h3>No projects in this view</h3>
          <p>New project submissions will appear here for review.</p>
        </div>
      ) : (
        <div className="admin-record-list">
          {visibleSubmissions.map((submission) => (
            <article className="admin-record-card" key={submission.id}>
              <div className="admin-record-topline">
                <div>
                  <span className={`admin-status ${submission.review_status}`}>
                    {submission.review_status}
                  </span>
                  <h3>{submission.project_name}</h3>
                  <p>by {submission.creator_name}</p>
                </div>
                <span className="admin-date">
                  {new Date(submission.submitted_at).toLocaleDateString()}
                </span>
              </div>
              {editingId === submission.id && editForm ? (
                <form
                  className="project-edit-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveProjectDetails(submission);
                  }}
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
                  {canAssignOwners && (
                    <label>
                      Link owner account
                      <select
                        value={editForm.owner_id}
                        onChange={(event) =>
                          setEditForm({ ...editForm, owner_id: event.target.value })
                        }
                      >
                        <option value="">No linked account</option>
                        {owners.map((owner) => (
                          <option key={owner.id} value={owner.id}>
                            {owner.real_name || owner.email} ({owner.email})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="project-edit-wide">
                    Description
                    <textarea
                      rows={4}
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
                      placeholder="React, Python, Arduino…"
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
                      placeholder="https://github.com/…"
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
                      placeholder="https://…"
                    />
                  </label>
                  <label className="project-edit-wide">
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
                      placeholder="https://…"
                    />
                  </label>
                  {editForm.cover_image_url && (
                    <img
                      className="project-edit-cover-preview"
                      src={editForm.cover_image_url}
                      alt="Cover preview"
                    />
                  )}
                  <label className="project-edit-wide project-image-picker">
                    <span><ImagePlus size={16} /> Add project images</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      onChange={(event) => selectImages(event.target.files)}
                    />
                    <small>JPG, PNG, WebP, or GIF; up to 5 MB per image.</small>
                  </label>
                  <label className="project-edit-wide project-image-picker">
                    <span><ImagePlus size={16} /> Upload cover image</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(event) =>
                        selectCoverImage(event.target.files?.[0])
                      }
                    />
                    {coverImageFile && <small>{coverImageFile.name}</small>}
                  </label>
                  {editForm.additional_images.length > 0 && (
                    <div className="project-image-list project-edit-wide">
                      {editForm.additional_images.map((url, index) => (
                        <div className="project-image-item" key={`${url}-${index}`}>
                          <img src={url} alt={`Project image ${index + 1}`} />
                          <button
                            className="button secondary compact-button"
                            type="button"
                            onClick={() =>
                              setEditForm({
                                ...editForm,
                                additional_images: editForm.additional_images.filter(
                                  (_, imageIndex) => imageIndex !== index,
                                ),
                              })
                            }
                          >
                            <Trash2 size={14} /> Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {imageFiles.length > 0 && (
                    <ul className="pending-project-images project-edit-wide">
                      {imageFiles.map((file, index) => (
                        <li key={`${file.name}-${index}`}>
                          <span>{file.name}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${file.name}`}
                            onClick={() =>
                              setImageFiles((current) =>
                                current.filter((_, fileIndex) => fileIndex !== index),
                              )
                            }
                          >
                            <X size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="admin-record-actions project-edit-wide">
                    <button
                      className="button primary compact-button"
                      type="submit"
                      disabled={savingId === submission.id}
                    >
                      <Save size={15} />
                      {savingId === submission.id ? "Saving…" : "Save project"}
                    </button>
                    <button
                      className="button secondary compact-button"
                      type="button"
                      disabled={savingId === submission.id}
                      onClick={() => {
                        setEditingId(null);
                        setEditForm(null);
                        setImageFiles([]);
                        setCoverImageFile(null);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {submission.cover_image_url && (
                    <img
                      className="project-submission-cover"
                      src={submission.cover_image_url}
                      alt={`${submission.project_name} cover`}
                    />
                  )}
                  <p className="project-submission-description">
                    {submission.description}
                  </p>
                  <div className="project-submission-meta">
                    {submission.technologies && <span>{submission.technologies}</span>}
                    {submission.github_url && (
                      <a href={submission.github_url} target="_blank" rel="noreferrer">
                        Source <ExternalLink size={14} />
                      </a>
                    )}
                    {submission.live_url && (
                      <a href={submission.live_url} target="_blank" rel="noreferrer">
                        Live project <ExternalLink size={14} />
                      </a>
                    )}
                    {submission.additional_images.length > 0 && (
                      <span>
                        {submission.additional_images.length} additional image
                        {submission.additional_images.length === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>
                  <div className="admin-record-actions">
                    <button
                      className="button secondary compact-button"
                      type="button"
                      onClick={() => startEditing(submission)}
                    >
                      <Pencil size={15} /> Edit details &amp; images
                    </button>
                    {submission.review_status !== "approved" && (
                      <button
                        className="button primary compact-button"
                        type="button"
                        disabled={savingId === submission.id}
                        onClick={() => review(submission, "approved")}
                      >
                        <Check size={15} />
                        {savingId === submission.id
                          ? "Publishing…"
                          : "Approve & publish"}
                      </button>
                    )}
                    {submission.review_status !== "rejected" && (
                      <button
                        className="button secondary compact-button"
                        type="button"
                        disabled={savingId === submission.id}
                        onClick={() => review(submission, "rejected")}
                      >
                        <X size={15} /> Reject
                      </button>
                    )}
                    {(submission.review_status === "approved" ||
                      submission.review_status === "rejected") && (
                      <button
                        className="button secondary compact-button"
                        type="button"
                        disabled={savingId === submission.id}
                        onClick={() =>
                          void sendDecisionEmail(
                            submission.id,
                            submission.review_status === "approved"
                              ? "approved"
                              : "rejected",
                          )
                        }
                      >
                        {savingId === submission.id
                          ? "Sending…"
                          : "Resend decision email"}
                      </button>
                    )}
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
