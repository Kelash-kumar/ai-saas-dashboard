'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { http } from '@/lib/api/client';
import { Icon } from '@/components/ui/icon';
import { DirectoryHeader } from '@/components/ui/directory-header';
import { useSession } from '@/components/providers/session-provider';
import type { Workspace } from '@/lib/workspaces/types';

export function WorkspaceDirectory({ workspaces, verified, failure }: { workspaces: Workspace[]; verified: boolean; failure?: string }) {
    const router = useRouter();
    const { principal } = useSession();
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState(false);
    const [creating, setCreating] = useState(false);
    const [search, setSearch] = useState('');
    const [role, setRole] = useState('');
    const visible = workspaces.filter((w) => w.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()) && (!role || w.role === role));
    return (
        <div className="resource-directory workspace-directory">
            <DirectoryHeader
                eyebrow="YOUR WORKSPACES"
                title="Workspaces"
                description="A home for your chatbots, knowledge and team."
                actions={
                    verified && workspaces.length > 0 ? (
                        <button
                            type="button"
                            className="btn btn-primary"
                            aria-expanded={creating}
                            aria-controls="workspace-create-panel"
                            onClick={() => {
                                setCreating(!creating);
                                setError('');
                            }}
                        >
                            <Icon name={creating ? 'close' : 'plus'} className="size-4" />
                            {creating ? 'Cancel' : 'New workspace'}
                        </button>
                    ) : undefined
                }
            />
            {failure && (
                <p className="login-error" role="alert">
                    {failure}
                </p>
            )}
            {!verified ? (
                <section className="panel workspace-onboarding">
                    <span className="workspace-feature-icon">
                        <Icon name="check" className="size-6" />
                    </span>
                    <h2>Verify your email first</h2>
                    <p>Confirm {principal.email} to create or join a workspace.</p>
                    <button
                        className="btn btn-primary"
                        disabled={busy || sent}
                        onClick={async () => {
                            setBusy(true);
                            setError('');
                            try {
                                await http.post('/api/session/resend', { email: principal.email }, { renew: false });
                                setSent(true);
                            } catch (reason) {
                                setError(reason instanceof Error ? reason.message : 'Please try again.');
                            } finally {
                                setBusy(false);
                            }
                        }}
                    >
                        {sent ? 'Verification instructions queued' : 'Resend verification email'}
                    </button>
                </section>
            ) : (
                <>
                    {!!workspaces.length && (
                        <>
                            <div className="panel directory-toolbar">
                                <div className="directory-search">
                                    <Icon name="search" className="size-4" />
                                    <input
                                        className="form-input"
                                        aria-label="Search workspaces"
                                        placeholder="Search workspaces…"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        maxLength={100}
                                    />
                                </div>
                                <select className="form-input" aria-label="Filter workspace access" value={role} onChange={(e) => setRole(e.target.value)}>
                                    <option value="">All access levels</option>
                                    <option value="owner">Owner</option>
                                    <option value="editor">Editor</option>
                                    <option value="viewer">Viewer</option>
                                </select>
                                {(search || role) && (
                                    <button
                                        className="btn btn-secondary"
                                        onClick={() => {
                                            setSearch('');
                                            setRole('');
                                        }}
                                    >
                                        Clear filters
                                    </button>
                                )}
                                <span className="directory-result-count" role="status">
                                    {visible.length} workspace{visible.length === 1 ? '' : 's'}
                                </span>
                            </div>
                            {!visible.length && (
                                <section className="panel directory-empty">
                                    <Icon name="search" className="size-6" />
                                    <h2>No matching workspaces</h2>
                                    <p>Try another name or access level.</p>
                                    <button
                                        className="btn btn-secondary"
                                        onClick={() => {
                                            setSearch('');
                                            setRole('');
                                        }}
                                    >
                                        Clear filters
                                    </button>
                                </section>
                            )}
                            <div className="workspace-grid directory-grid">
                                {visible.map((workspace) => (
                                    <Link href={'/w/' + workspace.id} className="panel workspace-card" key={workspace.id}>
                                        <span className="workspace-feature-icon directory-initials" aria-hidden="true">
                                            {workspace.name
                                                .split(/\s+/)
                                                .filter(Boolean)
                                                .slice(0, 2)
                                                .map((word) => word[0])
                                                .join('')
                                                .toUpperCase()}
                                        </span>
                                        <span className="workspace-role">{workspace.role}</span>
                                        <h2>{workspace.name}</h2>
                                        <p>{workspace.role === 'owner' ? 'Manage your assistants and invite your team.' : 'Collaborate with your team and explore their assistants.'}</p>
                                        <span className="workspace-card-link">
                                            Open workspace <span>→</span>
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        </>
                    )}
                    {(!workspaces.length || creating) && (
                        <section className="panel workspace-onboarding" id="workspace-create-panel">
                            <span className="workspace-feature-icon">
                                <Icon name="plus" className="size-6" />
                            </span>
                            <h2>{workspaces.length ? 'Create a workspace' : 'Create your first workspace'}</h2>
                            <p>A workspace keeps your chatbots, knowledge and team together. Choose your company or team name; you can change it later.</p>
                            <form
                                onSubmit={async (event) => {
                                    event.preventDefault();
                                    if (busy) return;
                                    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
                                    setBusy(true);
                                    setError('');
                                    try {
                                        const response = await http.post<{ data: Workspace }>('/api/workspaces', { name });
                                        router.push('/w/' + response.data.id);
                                        router.refresh();
                                    } catch (reason) {
                                        setError(reason instanceof Error ? reason.message : 'Could not create workspace.');
                                    } finally {
                                        setBusy(false);
                                    }
                                }}
                            >
                                <label className="form-label" htmlFor="workspace-name">
                                    Workspace name
                                </label>
                                <div className="workspace-create-row">
                                    <input id="workspace-name" name="name" className="form-input" placeholder="e.g. Acme Support" required maxLength={100} disabled={busy} autoFocus={creating} />
                                    <button className="btn btn-primary" disabled={busy}>
                                        <Icon name="plus" className="size-4" />
                                        {busy ? 'Creating…' : 'Create workspace'}
                                    </button>
                                    {!!workspaces.length && (
                                        <button
                                            type="button"
                                            className="btn btn-secondary"
                                            disabled={busy}
                                            onClick={() => {
                                                setCreating(false);
                                                setError('');
                                            }}
                                        >
                                            Cancel
                                        </button>
                                    )}
                                </div>
                            </form>
                            {!workspaces.length && (
                                <ol className="directory-start-steps">
                                    <li>
                                        <span>1</span>Create a workspace
                                    </li>
                                    <li>
                                        <span>2</span>Create your assistant
                                    </li>
                                    <li>
                                        <span>3</span>Add knowledge &amp; share
                                    </li>
                                </ol>
                            )}
                        </section>
                    )}
                </>
            )}
            {error && (
                <p className="login-error mt-4" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}
