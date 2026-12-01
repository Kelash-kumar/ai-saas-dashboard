'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BotFrame } from './bot-frame';
import { Icon } from '@/components/ui/icon';
import { http, ApiError } from '@/lib/api/client';
import type { Chatbot } from '@/lib/chatbots/types';
import type { Workspace } from '@/lib/workspaces/types';
import type { Publication } from '@/lib/chatbots/public-types';
export function BotPublish({ workspace, bot, initial, appOrigin }: { workspace: Workspace; bot: Chatbot; initial: Publication; appOrigin: string }) {
    const router = useRouter();
    const [channel, setChannel] = useState<'link' | 'website'>('link');
    const [publication, setPublication] = useState(initial),
        [origins, setOrigins] = useState(initial.origins.join('\n')),
        [confirmed, setConfirmed] = useState(false),
        [busy, setBusy] = useState(false),
        [error, setError] = useState(''),
        [conflict, setConflict] = useState(false),
        [notice, setNotice] = useState('');
    const path = `/api/workspaces/${workspace.id}/bots/${bot.id}/publication`;
    const owner = workspace.role === 'owner';
    const live = publication.enabled && bot.status === 'live';
    const link = `${appOrigin}/chat/${bot.id}`;
    const snippet = `<script src="${appOrigin}/widget/v1.js" data-bot-id="${bot.id}" async></script>`;
    async function save(pause = false) {
        setBusy(true);
        setError('');
        setConflict(false);
        setNotice('');
        try {
            await http.post(
                path + (pause ? '/pause' : ''),
                pause
                    ? {}
                    : {
                          origins: origins
                              .split(/\r?\n/)
                              .map((s) => s.trim())
                              .filter(Boolean),
                          confirmPublicKnowledge: confirmed,
                          expectedVersion: publication.version,
                          knowledge: publication.sources.map(({ id, revision }) => ({ id, revision })),
                      },
            );
            const result = await http.get<{ data: Publication }>(path);
            setPublication(result.data);
            setConfirmed(false);
            setNotice(pause ? 'Public chat paused. Existing visitor sessions are revoked.' : 'Your chatbot is published. Copy the link or add the script to your website.');
            router.refresh();
        } catch (e) {
            setConflict(e instanceof ApiError && e.status === 409);
            setError(e instanceof Error ? e.message : 'Unable to update publication.');
        } finally {
            setBusy(false);
        }
    }
    async function reviewLatest() {
        setBusy(true);
        try {
            const { data } = await http.get<{ data: Publication }>(path);
            setPublication(data);
            setOrigins(data.origins.join('\n'));
            setConfirmed(false);
            setConflict(false);
            setError('');
            setNotice('Review the current sources and websites, then confirm before publishing.');
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unable to reload publication.');
        } finally {
            setBusy(false);
        }
    }
    async function copy(value: string) {
        try {
            await navigator.clipboard.writeText(value);
            setNotice('Copied to clipboard.');
        } catch {
            setError('Select and copy the text below.');
        }
    }
    return (
        <BotFrame workspace={workspace} bot={bot} active="publish">
            <div className="assistant-section-heading">
                <div>
                    <span className="assistant-kicker">READY WHEN YOU ARE</span>
                    <h2>A helpful conversation, everywhere.</h2>
                    <p>Review your knowledge, then share your chatbot with the world.</p>
                </div>
            </div>
            <div className="publish-grid">
                <section className="panel publish-panel">
                    <span className="eyebrow">REVIEW &amp; PUBLISH</span>
                    <div className="publish-title">
                        <div>
                            <h2>Share your assistant</h2>
                            <p>One public link. A small script for any website.</p>
                        </div>
                        <span className={'bot-status bot-status-' + (live ? 'live' : 'paused')}>{live ? 'Published' : 'Offline'}</span>
                    </div>
                    <label className="form-label" htmlFor="publish-origins">
                        Allowed websites
                    </label>
                    <textarea
                        id="publish-origins"
                        className="form-input"
                        rows={4}
                        placeholder={'https://example.com\nhttps://www.example.com'}
                        value={origins}
                        onChange={(e) => setOrigins(e.target.value)}
                        disabled={!owner || busy}
                    />
                    <p className="publish-help">One exact website origin per line, up to 20. Add www and subdomains separately. Your hosted chat link is also public.</p>
                    <h3>Public knowledge</h3>
                    <p className="publish-help">
                        Publishing approves the currently indexed revisions below. New sources and updated revisions require publishing again. Removed sources stop being used immediately.
                    </p>
                    {publication.sources.length ? (
                        <ul className="publish-sources">
                            {publication.sources.map((s) => (
                                <li key={s.id}>
                                    <span>{s.name}</span>
                                    <small>{s.approved ? 'Approved' : 'Ready to publish'}</small>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="publish-help">
                            No indexed knowledge yet. The assistant will use your configured fallback. <Link href={`/w/${workspace.id}/bots/${bot.id}/knowledge`}>Add knowledge first</Link>
                        </p>
                    )}
                    <label className="publish-confirm">
                        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={!owner || busy} />
                        <span>I confirm this knowledge can be used in public answers and contains no private customer information.</span>
                    </label>
                    {!owner && <p>Only the workspace owner can publish or pause public chat.</p>}
                    <div className="publish-actions">
                        <button className="btn btn-primary" disabled={!owner || !confirmed || busy} onClick={() => void save()}>
                            {busy ? 'Saving…' : publication.version ? 'Publish updates' : 'Publish chatbot'}
                        </button>
                        {publication.enabled && (
                            <button className="btn btn-danger" disabled={!owner || busy} onClick={() => void save(true)}>
                                Pause public chat
                            </button>
                        )}
                    </div>
                    {error && (
                        <p role="alert" className="text-danger">
                            {error}
                        </p>
                    )}
                    {conflict && (
                        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void reviewLatest()}>
                            Review latest knowledge
                        </button>
                    )}
                    {notice && <p role="status">{notice}</p>}
                </section>
                <section className="panel publish-panel">
                    <span className="eyebrow">SHARE YOUR CHATBOT</span>
                    <h2>Choose how to share.</h2>
                    <p>Send a link, or make your assistant part of your website.</p>
                    <div className="assistant-share-options" role="group" aria-label="Sharing method">
                        <button type="button" aria-pressed={channel === 'link'} onClick={() => setChannel('link')}>
                            <Icon name="chat" className="size-5" />
                            <strong>Share a link</strong>
                            <small>No website needed</small>
                        </button>
                        <button type="button" aria-pressed={channel === 'website'} onClick={() => setChannel('website')}>
                            <Icon name="globe" className="size-5" />
                            <strong>Website widget</strong>
                            <small>A chat bubble on your site</small>
                        </button>
                    </div>
                    {!live && (
                        <p className="assistant-share-notice">
                            <Icon name="admin" className="size-4" />
                            Publish your chatbot to make it available to visitors.
                        </p>
                    )}
                    {channel === 'link' ? (
                        <div className="assistant-share-detail">
                            <label className="form-label" htmlFor="public-link">
                                Your chatbot’s link
                            </label>
                            <input id="public-link" className="form-input" readOnly value={link} />
                            <div className="publish-actions">
                                <button type="button" className="btn btn-primary" onClick={() => void copy(link)}>
                                    Copy link
                                </button>
                                {live && (
                                    <a className="btn btn-secondary" href={link} target="_blank" rel="noopener noreferrer">
                                        Open chat
                                    </a>
                                )}
                            </div>
                            <p className="publish-help">Share it in an email, a message, or anywhere your customers are.</p>
                        </div>
                    ) : (
                        <div className="assistant-share-detail">
                            <label className="form-label" htmlFor="public-script">
                                Your website snippet
                            </label>
                            <textarea id="public-script" className="form-input publish-code" rows={5} readOnly value={snippet} />
                            <button type="button" className="btn btn-primary" onClick={() => void copy(snippet)}>
                                Copy website code
                            </button>
                            <p className="publish-help">
                                Add this code before your website’s closing body tag, and allow your website address in the publishing settings. Customize the bubble in Customize.
                            </p>
                        </div>
                    )}
                </section>
            </div>
        </BotFrame>
    );
}
