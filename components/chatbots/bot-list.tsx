'use client';
import Link from 'next/link';
import Image from 'next/image';
import { DirectoryHeader } from '@/components/ui/directory-header';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Icon } from '@/components/ui/icon';
import { useGlobalLoadingEffect } from '@/hooks/use-global-loader';
import type { Workspace } from '@/lib/workspaces/types';
import type { BotPage } from '@/lib/chatbots/types';

export function BotList({ workspace, page, query }: { workspace: Workspace; page: BotPage; query: Record<string, string | undefined> }) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    useGlobalLoadingEffect(pending);
    const base = '/w/' + workspace.id + '/bots';
    const editable = workspace.role !== 'viewer';
    function navigate(changes: Record<string, string>) {
        const params = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined) as [string, string][]);
        for (const [key, value] of Object.entries(changes)) {
            if (value) params.set(key, value);
            else params.delete(key);
        }
        startTransition(() => router.push(base + (params.size ? '?' + params : '')));
    }
    const filtered = Boolean(query.search || query.status);
    return (
        <div className="resource-directory chatbot-directory">
            <div className="bot-list-breadcrumb">
                <Link href="/workspaces">Workspaces</Link>
                <span>/</span>
                <span>{workspace.name}</span>
            </div>
            <DirectoryHeader
                eyebrow="YOUR AI ASSISTANTS"
                title="Chatbots"
                description="Build an assistant, add your knowledge, and share it with customers."
                actions={
                    <>
                        <Link className="btn btn-secondary" href={'/w/' + workspace.id + '/settings'}>
                            <Icon name="settings" className="size-4" />
                            Workspace settings
                        </Link>
                        {editable && (
                            <Link className="btn btn-primary" href={base + '/new'}>
                                <Icon name="plus" className="size-4" />
                                Create chatbot
                            </Link>
                        )}
                    </>
                }
            />
            <div className="directory-context">
                <span className="workspace-role">{workspace.role} access</span>
                <span>{workspace.name}</span>
                <Link href={'/w/' + workspace.id + '/usage'}>Usage &amp; limits →</Link>
            </div>
            {(!!page.meta.total || filtered) && (
                <div className="panel bot-list-toolbar directory-toolbar">
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            navigate({ search: String(new FormData(event.currentTarget).get('search') ?? '').trim(), page: '1' });
                        }}
                    >
                        <Icon name="search" className="size-4" />
                        <input
                            key={query.search ?? ''}
                            className="form-input"
                            name="search"
                            aria-label="Search chatbots"
                            placeholder="Find a chatbot…"
                            defaultValue={query.search ?? ''}
                            maxLength={100}
                        />
                        <button className="btn btn-secondary" disabled={pending}>
                            Search
                        </button>
                    </form>
                    <select
                        className="form-input"
                        aria-label="Filter chatbot status"
                        value={query.status ?? ''}
                        disabled={pending}
                        onChange={(event) => navigate({ status: event.target.value, page: '1' })}
                    >
                        <option value="">All statuses</option>
                        <option value="draft">Draft</option>
                        <option value="paused">Paused</option>
                        <option value="live">Live</option>
                    </select>
                    {filtered && (
                        <button className="bot-text-button" onClick={() => startTransition(() => router.push(base))}>
                            Clear filters
                        </button>
                    )}
                    <span className="directory-result-count" aria-live="polite">
                        {page.meta.total} {filtered ? 'matching ' : ''}chatbot{page.meta.total === 1 ? '' : 's'}
                    </span>
                </div>
            )}
            {page.data.length ? (
                <div className="bot-grid directory-grid">
                    {page.data.map((bot) => (
                        <Link className="panel bot-card" href={base + '/' + bot.id} key={bot.id}>
                            <div className="bot-card-top">
                                <span className="bot-mark" style={{ color: bot.settings.appearance.accent }}>
                                    {bot.settings.identity.avatarId ? (
                                        <Image unoptimized src={`/api/bot-avatars/${workspace.id}/${bot.id}?id=${bot.settings.identity.avatarId}`} width={44} height={44} alt="" />
                                    ) : (
                                        <Icon name="roles" className="size-6" />
                                    )}
                                </span>
                                <span className={'bot-status bot-status-' + bot.status}>{bot.status}</span>
                            </div>
                            <h2>{bot.name}</h2>
                            <p>{bot.settings.greeting}</p>
                            <div className="directory-card-meta">Updated {new Date(bot.updatedAt).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</div>
                            <div className="bot-card-footer">
                                <span>{bot.modelKey.replace(/^.*:/, '').replace(/-\d{4}-\d{2}-\d{2}$/, '')}</span>
                                <strong>
                                    Open chatbot <span>→</span>
                                </strong>
                            </div>
                        </Link>
                    ))}
                </div>
            ) : (
                <section className="panel bot-empty">
                    <span className="bot-mark">
                        <Icon name="roles" className="size-7" />
                    </span>
                    <h2>{filtered ? 'No matching chatbots' : 'Create your first assistant'}</h2>
                    <p>
                        {filtered
                            ? 'Try a different name or clear your filters.'
                            : editable
                              ? 'Add your knowledge, test a question, then share a link or install it on your website.'
                              : 'Your team’s chatbots will appear here. Ask an owner or editor to create one.'}
                    </p>
                    {editable && !filtered && (
                        <Link href={base + '/new'} className="btn btn-primary">
                            <Icon name="plus" className="size-4" />
                            Create your first chatbot
                        </Link>
                    )}
                    {filtered && (
                        <button className="btn btn-secondary" onClick={() => startTransition(() => router.push(base))}>
                            Clear filters
                        </button>
                    )}
                </section>
            )}
            {(page.meta.hasNextPage || page.meta.hasPreviousPage) && (
                <div className="bot-pagination">
                    <span>
                        Page {page.meta.page} of {page.meta.totalPages}
                    </span>
                    <div>
                        <button className="btn btn-secondary" disabled={pending || !page.meta.hasPreviousPage} onClick={() => navigate({ page: String(page.meta.page - 1) })}>
                            Previous
                        </button>
                        <button className="btn btn-secondary" disabled={pending || !page.meta.hasNextPage} onClick={() => navigate({ page: String(page.meta.page + 1) })}>
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
