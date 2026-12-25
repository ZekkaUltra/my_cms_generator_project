import { useState, type FormEvent } from "react";
import { useAuth, type Role } from "@/features/auth/authContext";
import { inviteSchema } from "@/features/auth/authSchemas";
import type { Member } from "@/features/sites/types";
import { describeIssue } from "@/renderer/blockSchemas";
import { ApiError } from "@/shared/lib/apiClient";
import { Button } from "@/shared/ui/Button";
import { useChangeMemberRole, useInviteMember, useMembers, useRemoveMember } from "./hooks";
import { ROLES, roleDescriptions, roleLabels } from "./roles";

const message = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

/** Admins: who belongs to the site, their roles, and invitations. */
export function MembersSection({ site }: { site: string }) {
  const { user } = useAuth();
  const { data: members, isPending, isError } = useMembers(site);
  const changeRole = useChangeMemberRole(site);
  const remove = useRemoveMember(site);
  const [error, setError] = useState<string | null>(null);
  const busy = changeRole.isPending || remove.isPending;

  async function handleRole(member: Member, role: Role) {
    setError(null);
    try {
      await changeRole.mutateAsync({ userId: member.userId, role });
    } catch (err) {
      setError(message(err, "Could not change the role."));
    }
  }

  async function handleRemove(member: Member) {
    const question = member.pending
      ? `Cancel the invitation of ${member.name}?`
      : `Remove ${member.name} from this site? They lose access right away.`;
    if (!window.confirm(question)) return;
    setError(null);
    try {
      await remove.mutateAsync(member.userId);
    } catch (err) {
      setError(message(err, "Could not remove this person."));
    }
  }

  return (
    <section className="settings-section" aria-labelledby="members-title">
      <h2 id="members-title">Members</h2>
      <dl className="role-help muted">
        {ROLES.map((role) => (
          <div key={role}>
            <dt>{roleLabels[role]}</dt>
            <dd>{roleDescriptions[role]}</dd>
          </div>
        ))}
      </dl>
      {isPending && <p className="muted">Loading…</p>}
      {isError && <p>Could not load the members.</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {members && (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {members.map((member) => {
              const isYou = member.userId === user?.id;
              return (
                <tr key={member.userId}>
                  <td>
                    {member.name} {isYou && <span className="muted">(you)</span>}{" "}
                    {member.pending && <span className="badge badge-draft">invited</span>}
                  </td>
                  <td>{member.email}</td>
                  <td>
                    {isYou ? (
                      roleLabels[member.role]
                    ) : (
                      <select
                        value={member.role}
                        disabled={busy}
                        aria-label={`Role of ${member.name}`}
                        onChange={(e) => void handleRole(member, e.target.value as Role)}
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {roleLabels[role]}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td>
                    {!isYou && (
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void handleRemove(member)}
                        aria-label={
                          member.pending
                            ? `Cancel the invitation of ${member.name}`
                            : `Remove ${member.name}`
                        }
                      >
                        {member.pending ? "Cancel invitation" : "Remove"}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <InviteForm site={site} />
    </section>
  );
}

function InviteForm({ site }: { site: string }) {
  const invite = useInviteMember(site);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("editor");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const parsed = inviteSchema.safeParse({ email, role });
    if (!parsed.success) return setError(describeIssue(parsed.error));
    try {
      const member = await invite.mutateAsync(parsed.data);
      setEmail("");
      setNotice(
        member.emailed
          ? `${member.name} is invited and was told by email. They accept from “Your sites”.`
          : `${member.name} is invited, but no email could be sent: tell them to log in and open “Your sites” to accept.`,
      );
    } catch (err) {
      setError(message(err, "Could not send the invitation."));
    }
  }

  return (
    <form className="invite-form" onSubmit={handleSubmit} noValidate>
      <h3>Invite someone</h3>
      <p className="muted">
        They need an account first. They get an email, and accept from their list of sites.
      </p>
      <div className="new-page-fields">
        <div className="field">
          <label htmlFor="invite-email">Email</label>
          <input
            id="invite-email"
            type="email"
            value={email}
            maxLength={254}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
              setNotice(null);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="invite-role">Role</label>
          <select id="invite-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabels[r]}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={invite.isPending}>
          {invite.isPending ? "Inviting…" : "Invite"}
        </Button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
    </form>
  );
}
