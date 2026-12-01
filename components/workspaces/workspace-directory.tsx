'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { http } from '@/lib/api/client';
import { Icon } from '@/components/ui/icon';
import { DirectoryHeader } from '@/components/ui/directory-header';
import { CreateBot } from '@/components/chatbots/create-bot';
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
    const visible = workspaces.filter((w) => w.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
    return (
        <div className="resource-directory workspace-directory assistant-directory">
            <DirectoryHeader
                eyebrow="A LITTLE SPACE FOR BIG IDEAS"
                title="Workspaces"
                description={workspaces.length ? 'Pick up where you left off, or start something new.' : 'Your chatbots, knowledge and team. All together.'}
                actions={
                    verified && workspaces.length > 0 ? (
                        <button
                            type="button"
                            className="btn btn-secondary"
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
                <section className="panel workspace-onboarding assistant-verify">
                    <span className="assistant-feature-icon">
                        <Icon name="check" className="size-6" />
                    </span>
                    <h2>One quick check before we start.</h2>
                    <p>Confirm {principal.email} to create your first chatbot and keep your workspace secure.</p>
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
            ) : !workspaces.length && !failure ? (
                <CreateBot />
            ) : (
                <>
                    {workspaces.length > 3 && (
                        <div className="assistant-directory-search">
                            <Icon name="search" className="size-4" />
                            <input
                                className="form-input"
                                aria-label="Search workspaces"
                                placeholder="Find a workspace…"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                maxLength={100}
                            />
                        </div>
                    )}
                    {workspaces.length > 0 && (
                        <div className="assistant-workspace-list">
                            <div className="assistant-list-heading">
                                <span>Your workspaces</span>
                                <span>
                                    {workspaces.length} {workspaces.length === 1 ? 'workspace' : 'workspaces'}
                                </span>
                            </div>
                            {visible.map((workspace) => (
                                <Link href={`/w/${workspace.id}/bots`} className="assistant-workspace-row" key={workspace.id}>
                                    <span className="assistant-workspace-initials" aria-hidden="true">
                                        {workspace.name
                                            .split(/\s+/)
                                            .filter(Boolean)
                                            .slice(0, 2)
                                            .map((word) => word[0])
                                            .join('')
                                            .toUpperCase()}
                                    </span>
                                    <div>
                                        <h2>{workspace.name}</h2>
                                        <p>{workspace.role === 'owner' ? 'Your chatbots and team' : 'A shared space for your team'}</p>
                                    </div>
                                    <span className="workspace-role">{workspace.role}</span>
                                    <span className="assistant-open-label">Open workspace</span>
                                </Link>
                            ))}
                            {!visible.length && (
                                <div className="assistant-no-results">
                                    <h2>No matching workspaces</h2>
                                    <button className="btn btn-secondary" onClick={() => setSearch('')}>
                                        Clear search
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                    {creating && (
                        <section className="panel assistant-new-workspace" id="workspace-create-panel">
                            <div>
                                <h2>A fresh space for your team</h2>
                                <p>Keep a different business or project in its own workspace.</p>
                            </div>
                            <form
                                onSubmit={async (event) => {
                                    event.preventDefault();
                                    if (busy) return;
                                    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
                                    setBusy(true);
                                    setError('');
                                    try {
                                        const response = await http.post<{ data: Workspace }>('/api/workspaces', { name });
                                        router.push(`/w/${response.data.id}/bots/new`);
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
                                    <input id="workspace-name" name="name" className="form-input" placeholder="e.g. Acme Support" required maxLength={100} disabled={busy} autoFocus />
                                    <button className="btn btn-primary" disabled={busy}>
                                        {busy ? 'Creating…' : 'Create workspace'}
                                    </button>
                                </div>
                            </form>
                        </section>
                    )}
                    {workspaces.length > 0 && (
                        <div className="assistant-directory-tip">
                            <Icon name="bot" className="size-5" />
                            <span>One workspace, many possibilities. Create and manage all your chatbots inside.</span>
                        </div>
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
