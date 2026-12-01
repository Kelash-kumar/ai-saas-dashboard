'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BotFrame } from './bot-frame';
import { http, ApiError } from '@/lib/api/client';
import type { Chatbot } from '@/lib/chatbots/types';
import type { Workspace } from '@/lib/workspaces/types';
import type { Publication } from '@/lib/chatbots/public-types';
export function BotPublish({ workspace, bot, initial, appOrigin }: { workspace: Workspace; bot: Chatbot; initial: Publication; appOrigin: string }) {
    const router = useRouter();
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
            <div className="publish-grid">
                <section className="panel publish-panel">
                    <span className="eyebrow">01 · REVIEW &amp; PUBLISH</span>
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
                            No indexed knowledge yet. The assistant will use your configured fallback. <Link href={`/w/${workspace.id}/bots/${bot.id}/knowledge`}>Add knowledge first →</Link>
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
                    <span className="eyebrow">02 · INSTALL &amp; SHARE</span>
                    <h2>Install &amp; share</h2>
                    <p>Publish first, then open the link or add this script before your website’s closing body tag.</p>
                    <label className="form-label" htmlFor="public-link">
                        Hosted chat link
                    </label>
                    <input id="public-link" className="form-input" readOnly value={link} />
                    <div className="publish-actions">
                        <button className="btn btn-secondary" onClick={() => void copy(link)}>
                            Copy link
                        </button>
                        {live && (
                            <a className="btn btn-secondary" href={link} target="_blank" rel="noopener noreferrer">
                                Open chat ↗
                            </a>
                        )}
                    </div>
                    <label className="form-label" htmlFor="public-script">
                        Website script
                    </label>
                    <textarea id="public-script" className="form-input publish-code" rows={5} readOnly value={snippet} />
                    <button className="btn btn-secondary" onClick={() => void copy(snippet)}>
                        Copy script
                    </button>
                    <p className="publish-help">
                        Works with plain HTML and React websites. Appearance, greeting, launcher label and suggested questions come from Settings. Public conversations appear in Playground.
                    </p>
                </section>
            </div>
        </BotFrame>
    );
}
