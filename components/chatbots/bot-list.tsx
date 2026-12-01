'use client';
import Link from 'next/link';
import Image from 'next/image';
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
    const base = `/w/${workspace.id}/bots`;
    const editable = workspace.role !== 'viewer';
    const filtered = Boolean(query.search || query.status);
    function navigate(changes: Record<string, string>) {
        const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined) as [string, string][]);
        for (const [key, value] of Object.entries(changes)) {
            if (value) params.set(key, value);
            else params.delete(key);
        }
        startTransition(() => router.push(base + (params.size ? '?' + params : '')));
    }
    return (
        <div className="assistant-directory assistant-bot-directory">
            <header className="assistant-directory-heading">
                <div>
                    <span className="assistant-kicker">{workspace.name}</span>
                    <h1>
                        Your chatbots<span className="assistant-count">{page.meta.total}</span>
                    </h1>
                    <p>A little knowledge. Your brand’s voice. A better conversation.</p>
                </div>
                {editable && (
                    <Link className="btn btn-primary" href={base + '/new'}>
                        <Icon name="plus" className="size-4" />
                        Create chatbot
                    </Link>
                )}
            </header>
            {(page.meta.total > 0 || filtered) && (
                <div className="assistant-list-toolbar">
                    <div className="assistant-list-filters" role="group" aria-label="Filter chatbots">
                        {[
                            ['', 'All chatbots'],
                            ['live', 'Live'],
                            ['draft', 'Draft'],
                            ['paused', 'Paused'],
                        ].map(([value, label]) => (
                            <button key={label} type="button" aria-pressed={(query.status ?? '') === value} disabled={pending} onClick={() => navigate({ status: value!, page: '1' })}>
                                {label}
                            </button>
                        ))}
                    </div>
                    <form
                        className="assistant-search"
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
                            placeholder="Search chatbots"
                            defaultValue={query.search ?? ''}
                            maxLength={100}
                        />
                        <button type="submit" aria-label="Search chatbots" disabled={pending}>
                            <Icon name="search" className="size-4" />
                        </button>
                    </form>
                </div>
            )}
            {filtered && (
                <div className="assistant-filter-summary" role="status">
                    <span>
                        {page.meta.total} matching chatbot{page.meta.total === 1 ? '' : 's'}
                    </span>
                    <button type="button" onClick={() => startTransition(() => router.push(base))}>
                        Clear filters
                    </button>
                </div>
            )}
            {page.data.length ? (
                <div className="assistant-bot-grid">
                    {page.data.map((bot) => (
                        <article className="panel assistant-bot-card" key={bot.id}>
                            <Link className="assistant-bot-card-main" href={base + '/' + bot.id}>
                                <div className="assistant-card-top">
                                    <span className="bot-mark">
                                        {bot.settings.identity.avatarId ? (
                                            <Image unoptimized src={`/api/bot-avatars/${workspace.id}/${bot.id}?id=${bot.settings.identity.avatarId}`} width={44} height={44} alt="" />
                                        ) : (
                                            <Icon name="bot" className="size-6" />
                                        )}
                                    </span>
                                    <span className={'bot-status bot-status-' + bot.status}>{bot.status}</span>
                                </div>
                                <h2>{bot.name}</h2>
                                <p>{bot.settings.greeting}</p>
                                <div className="assistant-card-availability">
                                    <Icon name={bot.status === 'live' ? 'globe' : 'admin'} className="size-4" />
                                    {bot.status === 'live' ? 'Available to your visitors' : bot.status === 'paused' ? 'Public chat is paused' : 'Only visible to your team'}
                                </div>
                                <span className="assistant-card-open">Open chatbot</span>
                            </Link>
                            <div className="assistant-bot-card-footer">
                                <Link href={`${base}/${bot.id}/playground`}>
                                    <Icon name="chat" className="size-4" />
                                    Test chat
                                </Link>
                                <Link href={`${base}/${bot.id}/settings`}>
                                    <Icon name="palette" className="size-4" />
                                    {editable ? 'Customize' : 'Appearance'}
                                </Link>
                            </div>
                        </article>
                    ))}
                    {editable && !filtered && (
                        <Link className="assistant-add-card" href={base + '/new'}>
                            <span>
                                <Icon name="plus" className="size-6" />
                            </span>
                            <strong>Room for another idea?</strong>
                            <p>Create a chatbot for a different job.</p>
                            <b>Create chatbot</b>
                        </Link>
                    )}
                </div>
            ) : (
                <section className="panel assistant-bot-empty">
                    <span className="assistant-empty-art">
                        <Icon name={filtered ? 'search' : 'bot'} className="size-9" />
                    </span>
                    <span className="assistant-kicker">{filtered ? 'LET’S TRY ANOTHER SEARCH' : 'YOUR NEXT TEAMMATE STARTS HERE'}</span>
                    <h2>{filtered ? 'No chatbots found.' : 'Your first chatbot is a name away.'}</h2>
                    <p>
                        {filtered
                            ? 'Try another name, or clear your filters.'
                            : editable
                              ? 'Create an assistant, teach it your business, and let it lend a hand.'
                              : 'Your team’s chatbots will appear here. Ask an owner or editor to create one.'}
                    </p>
                    {filtered ? (
                        <button className="btn btn-secondary" onClick={() => startTransition(() => router.push(base))}>
                            Clear filters
                        </button>
                    ) : (
                        editable && (
                            <Link href={base + '/new'} className="btn btn-primary">
                                <Icon name="plus" className="size-4" />
                                Create chatbot
                            </Link>
                        )
                    )}
                    {!filtered && (
                        <div className="assistant-empty-steps">
                            <span>
                                <Icon name="bot" className="size-4" />
                                Create
                            </span>
                            <i />
                            <span>
                                <Icon name="book" className="size-4" />
                                Add knowledge
                            </span>
                            <i />
                            <span>
                                <Icon name="globe" className="size-4" />
                                Share
                            </span>
                        </div>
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
