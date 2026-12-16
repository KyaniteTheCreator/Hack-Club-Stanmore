import { FormEvent, useEffect, useState } from "react";
import { MailPlus, Save, Shield, UserRound, UserRoundX } from "lucide-react";
import { supabase } from "../../lib/supabase";

type SiteRole = "member" | "editor" | "administrator";

interface AdminUser {
  id: string;
  email: string;
  real_name: string;
  username: string | null;
  role: SiteRole;
  disabled: boolean;
  created_at: string;
}

interface UserDraft {
  real_name: string;
  role: SiteRole;
}

interface UserListResponse {
  users?: AdminUser[];
  error?: string;
}

interface ActionResponse {
  message?: string;
  error?: string;
}

export function UsersManager({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [drafts, setDrafts] = useState<Record<string, UserDraft>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<SiteRole>("member");

  async function loadUsers() {
    if (!supabase) {
      setLoading(false);
      setError("Supabase is not configured.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: invokeError } =
        await supabase.functions.invoke<UserListResponse>("manage-users", {
          body: { action: "list" },
        });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      const nextUsers = data?.users ?? [];
      setUsers(nextUsers);
      setDrafts(
        Object.fromEntries(
          nextUsers.map((user) => [
            user.id,
            { real_name: user.real_name, role: user.role },
          ]),
        ),
      );
      setError("");
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load users. Deploy the manage-users Edge Function first.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  async function saveUser(user: AdminUser, disabled = user.disabled) {
    if (!supabase) return;
    const draft = drafts[user.id];
    if (!draft) return;
    setSavingId(user.id);
    setError("");
    setNotice("");
    try {
      const { data, error: invokeError } =
        await supabase.functions.invoke<ActionResponse>("manage-users", {
          body: {
            action: "update",
            id: user.id,
            real_name: draft.real_name,
            role: draft.role,
            disabled,
          },
        });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id
            ? {
                ...item,
                real_name: draft.real_name,
                role: draft.role,
                disabled,
              }
            : item,
        ),
      );
      setNotice(
        disabled
          ? `${user.email} has been disabled.`
          : `${user.email} has been updated.`,
      );
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error ? saveError.message : "Unable to update user.",
      );
    } finally {
      setSavingId(null);
    }
  }

  async function inviteUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setInviting(true);
    setError("");
    setNotice("");
    try {
      const { data, error: invokeError } =
        await supabase.functions.invoke<ActionResponse>("manage-users", {
          body: {
            action: "invite",
            email: inviteEmail.trim(),
            real_name: inviteName.trim(),
            role: inviteRole,
          },
        });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setInviteName("");
      setInviteEmail("");
      setInviteRole("member");
      setNotice(
        data?.message ?? "Invitation sent. Ask them to check their email.",
      );
      await loadUsers();
    } catch (inviteError: unknown) {
      setError(
        inviteError instanceof Error
          ? inviteError.message
          : "Unable to invite this user.",
      );
    } finally {
      setInviting(false);
    }
  }

  return (
    <div className="admin-panel-stack">
      <div className="admin-panel-intro">
        <div>
          <span className="kicker">ACCOUNT ACCESS</span>
          <h2>Users</h2>
          <p>Invite accounts, edit names and site roles, or disable access.</p>
        </div>
        <span className="admin-count">{users.length} accounts</span>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="success-note" role="status">{notice}</div>}

      <form className="cms-card user-invite-form" onSubmit={inviteUser}>
        <div>
          <h3>Invite a user</h3>
          <p>Supabase Auth sends an invitation email to this address.</p>
        </div>
        <div className="cms-field-grid">
          <label>
            Name
            <input
              value={inviteName}
              onChange={(event) => setInviteName(event.target.value)}
            />
          </label>
          <label>
            Email
            <input
              type="email"
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Site role
            <select
              value={inviteRole}
              onChange={(event) =>
                setInviteRole(event.target.value as SiteRole)
              }
            >
              <option value="member">Member</option>
              <option value="editor">Editor</option>
              <option value="administrator">Administrator</option>
            </select>
          </label>
        </div>
        <button className="button primary" disabled={inviting}>
          <MailPlus size={16} />
          {inviting ? "Sending invitation…" : "Invite user"}
        </button>
      </form>

      <div className="admin-section-heading">
        <div>
          <h3>Existing accounts</h3>
          <p>Disabling an account is reversible and preserves its records.</p>
        </div>
        <button
          className="button secondary compact-button"
          type="button"
          onClick={() => void loadUsers()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <p className="admin-loading" role="status">Loading users…</p>
      ) : users.length === 0 ? (
        <div className="admin-empty">
          <UserRound size={28} />
          <h3>No user accounts found</h3>
          <p>Invited users will appear here after creating their account.</p>
        </div>
      ) : (
        <div className="admin-record-list">
          {users.map((user) => {
            const draft = drafts[user.id];
            const isSelf = user.id === currentUserId;
            return (
              <article className="admin-record-card user-record" key={user.id}>
                <div className="admin-record-topline">
                  <div>
                    <span className={`admin-status ${user.disabled ? "rejected" : "published"}`}>
                      {user.disabled ? "disabled" : "active"}
                    </span>
                    <h3>{user.real_name || "Unnamed user"}</h3>
                    <p>{user.email}</p>
                  </div>
                  <span className="admin-date">
                    Joined {new Date(user.created_at).toLocaleDateString()}
                  </span>
                </div>
                {draft && (
                  <div className="user-edit-fields">
                    <label>
                      Display name
                      <input
                        value={draft.real_name}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [user.id]: {
                              ...draft,
                              real_name: event.target.value,
                            },
                          }))
                        }
                      />
                    </label>
                    <label>
                      Site role
                      <select
                        value={draft.role}
                        disabled={isSelf}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [user.id]: {
                              ...draft,
                              role: event.target.value as SiteRole,
                            },
                          }))
                        }
                      >
                        <option value="member">Member</option>
                        <option value="editor">Editor</option>
                        <option value="administrator">Administrator</option>
                      </select>
                    </label>
                  </div>
                )}
                <div className="admin-record-actions">
                  <button
                    className="button primary compact-button"
                    type="button"
                    disabled={savingId === user.id || (isSelf && user.role === "administrator" && user.disabled)}
                    onClick={() => void saveUser(user)}
                  >
                    <Save size={15} /> Save user
                  </button>
                  {!isSelf && (
                    <button
                      className="button secondary compact-button"
                      type="button"
                      disabled={savingId === user.id}
                      onClick={() => void saveUser(user, !user.disabled)}
                    >
                      {user.disabled ? (
                        <><Shield size={15} /> Re-enable</>
                      ) : (
                        <><UserRoundX size={15} /> Disable account</>
                      )}
                    </button>
                  )}
                  {isSelf && (
                    <span className="admin-date">You cannot disable your own account.</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
