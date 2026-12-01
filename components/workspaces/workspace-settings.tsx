'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { http } from '@/lib/api/client';
import { useNotifications } from '@/components/providers/notification-provider';
import { Icon } from '@/components/ui/icon';
import type { Workspace, WorkspaceMember } from '@/lib/workspaces/types';

export function WorkspaceSettings({ workspace, members }: { workspace: Workspace; members: WorkspaceMember[] }) {
    const router = useRouter();
    const notify = useNotifications();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [confirmName, setConfirmName] = useState('');
    const owner = workspace.role === 'owner';
    const base = '/api/workspaces/' + workspace.id;
    async function action(path: string, method: 'post' | 'patch' | 'delete', body?: unknown) {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            if (method === 'delete') await http.delete(base + path);
            else await http[method](base + path, body);
            notify('Workspace updated.');
            if (method === 'delete' && !path) router.replace('/workspaces');
            router.refresh();
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not update workspace.');
        } finally {
            setBusy(false);
        }
    }
    return (
        <>
            <Link className="workspace-back" href="/workspaces">
                ← All workspaces
            </Link>
            <Link className="workspace-back bot-workspace-back" href={'/w/' + workspace.id + '/bots'}>
                Chatbots →
            </Link>
            <header className="page-heading">
                <div>
                    <span className="eyebrow">WORKSPACE</span>
                    <h1>{workspace.name}</h1>
                    <p>Manage the people and preferences behind your chatbots.</p>
                </div>
                <span className="workspace-role">{workspace.role}</span>
            </header>
            <div className="workspace-summary">
                <div className="panel">
                    <Icon name="users" className="size-5" />
                    <strong>{members.length}</strong>
                    <span>{members.length === 1 ? 'Team member' : 'Team members'}</span>
                </div>
                <div className="panel">
                    <Icon name="roles" className="size-5" />
                    <strong className="capitalize">{workspace.role}</strong>
                    <span>Your access</span>
                </div>
            </div>
            {error && (
                <p className="login-error mb-5" role="alert">
                    {error}
                </p>
            )}
            <section className="panel workspace-section">
                <div className="section-heading">
                    <div>
                        <h2>Workspace details</h2>
                        <p>{owner ? 'Keep a name your team can recognize.' : 'Workspace details are managed by the owner.'}</p>
                    </div>
                </div>
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        void action('', 'patch', { name: String(new FormData(event.currentTarget).get('name') ?? '').trim() });
                    }}
                >
                    <label className="form-label" htmlFor="workspace-settings-name">
                        Workspace name
                    </label>
                    <div className="workspace-create-row">
                        <input id="workspace-settings-name" key={workspace.name} name="name" className="form-input" defaultValue={workspace.name} required maxLength={100} disabled={!owner || busy} />
                        {owner && (
                            <button className="btn btn-primary" disabled={busy}>
                                Save changes
                            </button>
                        )}
                    </div>
                </form>
            </section>
            <section className="panel workspace-section">
                <div className="section-heading">
                    <div>
                        <h2>People with access</h2>
                        <p>{owner ? 'Add an existing verified account. Email invitations will come later.' : 'These roles apply only to this workspace.'}</p>
                    </div>
                </div>
                {owner && (
                    <form
                        className="workspace-member-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const form = event.currentTarget;
                            const data = new FormData(form);
                            void action('/members', 'post', { email: data.get('email'), role: data.get('role') });
                        }}
                    >
                        <div>
                            <label className="form-label" htmlFor="member-email">
                                Member email
                            </label>
                            <input className="form-input" type="email" id="member-email" name="email" placeholder="teammate@example.com" maxLength={320} required disabled={busy} />
                        </div>
                        <div>
                            <label className="form-label" htmlFor="member-role">
                                Access
                            </label>
                            <select className="form-input" id="member-role" name="role" disabled={busy}>
                                <option value="editor">Editor</option>
                                <option value="viewer">Viewer</option>
                            </select>
                        </div>
                        <button className="btn btn-primary" disabled={busy}>
                            Add member
                        </button>
                    </form>
                )}
                <div className="table-scroll">
                    <table className="workspace-members">
                        <caption className="sr-only">Workspace members</caption>
                        <thead>
                            <tr>
                                <th>Person</th>
                                <th>Access</th>
                                {owner && <th>Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {members.map((member) => (
                                <tr key={member.userId}>
                                    <td>
                                        <strong>{[member.firstName, member.lastName].filter(Boolean).join(' ') || member.email}</strong>
                                        <small>{member.email}</small>
                                    </td>
                                    <td>
                                        {owner && member.role !== 'owner' ? (
                                            <select
                                                className="form-input"
                                                aria-label={'Access for ' + member.email}
                                                value={member.role}
                                                disabled={busy}
                                                onChange={(event) => void action('/members/' + member.userId, 'patch', { role: event.target.value })}
                                            >
                                                <option value="editor">Editor</option>
                                                <option value="viewer">Viewer</option>
                                            </select>
                                        ) : (
                                            <span className="workspace-role">{member.role}</span>
                                        )}
                                    </td>
                                    {owner && (
                                        <td>
                                            {member.role !== 'owner' && (
                                                <button className="workspace-remove" disabled={busy} onClick={() => void action('/members/' + member.userId, 'delete')}>
                                                    Remove
                                                </button>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="muted text-xs mt-4">Editors manage chatbot content. Viewers have read-only access. Only the owner manages people and workspace settings.</p>
            </section>
            {owner && (
                <section className="panel workspace-section workspace-danger">
                    <h2>Ownership and deletion</h2>
                    <p>These changes affect everyone in this workspace.</p>
                    {members.length > 1 && (
                        <details>
                            <summary>Transfer ownership</summary>
                            <p>The selected member becomes owner. You will keep editor access.</p>
                            <form
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    void action('/transfer', 'post', { userId: new FormData(event.currentTarget).get('userId') });
                                }}
                            >
                                <div className="workspace-create-row">
                                    <select name="userId" className="form-input" required disabled={busy}>
                                        <option value="">Choose a new owner</option>
                                        {members
                                            .filter((member) => member.role !== 'owner')
                                            .map((member) => (
                                                <option key={member.userId} value={member.userId}>
                                                    {member.email}
                                                </option>
                                            ))}
                                    </select>
                                    <button className="btn btn-secondary" disabled={busy}>
                                        Transfer ownership
                                    </button>
                                </div>
                            </form>
                        </details>
                    )}
                    <details>
                        <summary>Delete workspace</summary>
                        <p>
                            This permanently removes this workspace, its chatbots and memberships. Type <strong>{workspace.name}</strong> to confirm.
                        </p>
                        <div className="workspace-create-row">
                            <input className="form-input" aria-label="Confirm workspace name" value={confirmName} onChange={(event) => setConfirmName(event.target.value)} disabled={busy} />
                            <button className="btn crm-danger" disabled={busy || confirmName !== workspace.name} onClick={() => void action('', 'delete')}>
                                Delete workspace
                            </button>
                        </div>
                    </details>
                </section>
            )}
        </>
    );
}
