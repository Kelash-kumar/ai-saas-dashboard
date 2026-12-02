'use client';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BotFrame } from './bot-frame';
import { http } from '@/lib/api/client';
import type { Workspace } from '@/lib/workspaces/types';
import type { Chatbot } from '@/lib/chatbots/types';
import type { KnowledgeSource } from '@/lib/knowledge/types';
import { KnowledgeDialog } from './knowledge-dialog';
import { KnowledgeTextEditor } from './knowledge-text-editor';
import { KnowledgeSourceDetail } from './knowledge-source-detail';
import { WebsiteSourceDialog } from './website-source-dialog';

const errors: Record<string, string> = {
    INVALID_PDF: 'This file does not have a valid PDF header. Upload a PDF document.',
    INVALID_TEXT: 'Use a UTF-8 text file without binary content.',
    INVALID_FILE: 'The file could not be validated. Remove it and upload again.',
    UPLOAD_MISSING: 'The uploaded file is missing. Remove this source and upload again.',
    UPLOAD_INTERRUPTED: 'Upload interrupted. Remove this source and upload again.',
    UPLOAD_EXPIRED: 'Upload expired or was interrupted. Remove it and upload again.',
    STORAGE_UNAVAILABLE: 'Storage is temporarily unavailable. You can retry.',
    LEASE_EXPIRED: 'Processing was interrupted. You can retry.',
    EMPTY_DOCUMENT: 'No readable text was found. Add some text and save again.',
    OCR_REQUIRED: 'This PDF contains no readable text. Upload a searchable PDF or paste its text.',
    PDF_PASSWORD_REQUIRED: 'Remove the PDF password before uploading it.',
    PDF_PAGE_LIMIT: 'Use a PDF with 100 pages or fewer.',
    PDF_PROCESSING_LIMIT: 'This PDF is too complex to process. Split it into smaller files.',
    DOCUMENT_TOO_LARGE: 'Extracted text exceeds the processing limit. Split this document into smaller files.',
    USAGE_BUDGET_EXCEEDED: 'Not enough credits for indexing. Review Usage & limits, then Retry.',
    USAGE_RATE_LIMIT: 'The AI request limit was reached. Wait one minute, then Retry.',
    USAGE_CONCURRENCY_LIMIT: 'Other AI requests are running. Wait for them to finish, then Retry.',
    USAGE_IN_PROGRESS: 'This AI request is already running. Wait, then Retry to reuse its saved result.',
    USAGE_UNCERTAIN: 'The provider outcome needs review. Recover saved receipts in Usage & limits or ask an administrator, then Retry.',
    EMBEDDING_NOT_CONFIGURED: 'Indexing needs an embedding provider. Ask your administrator to finish setup, then Retry.',
    EMBEDDING_AUTH_FAILED: 'The embedding provider credentials need attention. Contact your administrator, then Retry.',
    EMBEDDING_UNAVAILABLE: 'The embedding provider is temporarily unavailable. You can retry.',
    EMBEDDING_RATE_LIMITED: 'The embedding provider limit was reached. Check its quota, then Retry.',
    INVALID_EMBEDDING_RESPONSE: 'The embedding provider returned an invalid result. You can retry.',
};
function label(source: KnowledgeSource) {
    if (source.state === 'deleting') return source.job?.status === 'failed' ? 'Removal failed' : 'Removing';
    switch (source.job?.status) {
        case 'completed':
            return source.activeRevision === source.revision ? 'Ready' : source.kind === 'website' ? 'Select pages' : 'Uploaded';
        case 'failed':
            return 'Needs attention';
        case 'running':
            return 'Indexing';
        case 'retry':
            return 'Retrying';
        case 'queued':
            return 'Queued';
        case 'uploading':
            return 'Uploading';
        case 'awaiting_upload':
            return 'Waiting for upload';
        default:
            return 'Pending';
    }
}
export function BotKnowledge({ workspace, bot, initialSources }: { workspace: Workspace; bot: Chatbot; initialSources: KnowledgeSource[] }) {
    const [sources, setSources] = useState(initialSources);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState<number | null>(null);
    const [removing, setRemoving] = useState<string | null>(null);
    const [action, setAction] = useState<string | null>(null);
    const [adding, setAdding] = useState<'text' | 'faq' | null>(null);
    const [detail, setDetail] = useState<KnowledgeSource | null>(null);
    const [website, setWebsite] = useState<string | null | undefined>(undefined);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('all');
    const category = (source: KnowledgeSource) => (source.state === 'deleting' ? 'processing' : source.job?.status === 'failed' ? 'attention' : source.activeRevision ? 'ready' : 'processing');
    const filters = [
        { key: 'all', label: 'All sources', count: sources.length },
        { key: 'ready', label: 'Ready', count: sources.filter((s) => category(s) === 'ready').length },
        { key: 'processing', label: 'Processing', count: sources.filter((s) => category(s) === 'processing').length },
        { key: 'attention', label: 'Needs attention', count: sources.filter((s) => category(s) === 'attention').length },
    ];
    const visible = sources.filter((source) => (filter === 'all' || category(source) === filter) && source.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
    const input = useRef<HTMLInputElement>(null);
    const xhr = useRef<XMLHttpRequest | null>(null);
    const mounted = useRef(true);
    const path = `/api/workspaces/${workspace.id}/bots/${bot.id}/sources`;
    const refresh = useCallback(
        async (signal?: AbortSignal) => {
            const result = await http.get<{ data: KnowledgeSource[] }>(path, { loading: false, signal });
            if (mounted.current) setSources(result.data);
        },
        [path],
    );
    const pending = sources.some((source) => ['awaiting_upload', 'uploading', 'queued', 'running', 'retry'].includes(source.job?.status ?? ''));
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
            xhr.current?.abort();
        };
    }, []);
    useEffect(() => {
        if (!pending) return;
        const controller = new AbortController();
        let timer: ReturnType<typeof setTimeout>;
        const poll = async () => {
            try {
                await refresh(controller.signal);
            } catch {
                /* Keep the last known status; the refresh control remains available. */
            }
            if (!controller.signal.aborted) timer = setTimeout(poll, 2500);
        };
        timer = setTimeout(poll, 2500);
        return () => {
            controller.abort();
            clearTimeout(timer);
        };
    }, [pending, refresh]);
    async function upload(file: File, replacement?: KnowledgeSource) {
        const type = /\.pdf$/i.test(file.name) ? 'application/pdf' : /\.txt$/i.test(file.name) ? 'text/plain' : '';
        if (!type || !file.size || file.size > (type === 'text/plain' ? 2097152 : 10485760)) {
            setError('Choose a PDF up to 10 MB or a UTF-8 .txt file up to 2 MB.');
            return;
        }
        setBusy(true);
        setError('');
        setProgress(0);
        try {
            const intent = await http.post<{ data: { sourceId: string; upload: { headers: Record<string, string> } } }>(
                path + (replacement ? '/' + replacement.id + '/uploads' : '/uploads'),
                { name: file.name, bytes: file.size, contentType: type, ...(replacement ? { expectedRevision: replacement.revision } : {}) },
                { loading: false },
            );
            await new Promise<void>((resolve, reject) => {
                const request = new XMLHttpRequest();
                xhr.current = request;
                request.open('PUT', `/api/knowledge-upload?workspace=${workspace.id}&bot=${bot.id}&source=${intent.data.sourceId}`);
                request.timeout = 40000;
                request.setRequestHeader('Content-Type', type);
                const token = intent.data.upload.headers['X-Upload-Token'];
                if (!token) {
                    reject(new Error('Upload permission was not returned. Try again.'));
                    return;
                }
                request.setRequestHeader('X-Upload-Token', token);
                request.upload.onprogress = (event) => {
                    if (event.lengthComputable && mounted.current) setProgress(Math.round((event.loaded / event.total) * 100));
                };
                request.onload = () => {
                    if (request.status >= 200 && request.status < 300) resolve();
                    else {
                        let message = 'Upload failed. Remove the source and try again.';
                        try {
                            const body = JSON.parse(request.responseText);
                            if (typeof body.message === 'string') message = body.message;
                        } catch {}
                        reject(new Error(message));
                    }
                };
                request.onerror = request.ontimeout = request.onabort = () => reject(new Error('Upload interrupted. Remove the source and try again.'));
                request.send(file);
            });
            if (replacement) setDetail(null);
        } catch (cause) {
            if (mounted.current) setError(cause instanceof Error ? cause.message : 'Unable to upload.');
        } finally {
            xhr.current = null;
            if (mounted.current) {
                setBusy(false);
                setProgress(null);
                if (input.current) input.current.value = '';
                await refresh().catch(() => setError('Unable to refresh sources. Use Refresh to check your upload.'));
            }
        }
    }
    async function mutate(source: KnowledgeSource, retry: boolean) {
        setAction(source.id);
        setError('');
        try {
            if (retry) await http.post(path + '/' + source.id + '/retry', {}, { loading: false });
            else await http.delete(path + '/' + source.id, { loading: false });
            setRemoving(null);
            await refresh();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to update source.');
        } finally {
            setAction(null);
        }
    }
    return (
        <BotFrame workspace={workspace} bot={bot} active="knowledge">
            <div className="assistant-section-heading">
                <div>
                    <span className="assistant-kicker">TEACH YOUR ASSISTANT</span>
                    <h2>Good answers start here.</h2>
                    <p>Add what your chatbot should know. We’ll take care of making it searchable.</p>
                </div>
                <Link className="btn btn-secondary" href={`/w/${workspace.id}/bots/${bot.id}/playground`}>
                    <Icon name="chat" className="size-4" />
                    Test chat
                </Link>
            </div>
            {workspace.role !== 'viewer' && (
                <div className="assistant-source-choices">
                    <input
                        ref={input}
                        type="file"
                        accept=".pdf,.txt"
                        className="sr-only"
                        id="knowledge-file"
                        disabled={busy}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void upload(file);
                        }}
                    />
                    <button type="button" disabled={busy} onClick={() => setWebsite(null)}>
                        <span>
                            <Icon name="globe" className="size-5" />
                        </span>
                        <strong>Website</strong>
                        <small>Learn from your pages</small>
                        <Icon name="plus" className="size-4" />
                    </button>
                    <button type="button" disabled={busy} onClick={() => input.current?.click()}>
                        <span>
                            <Icon name="download" className="size-5" />
                        </span>
                        <strong>{busy ? 'Uploading…' : 'Upload a file'}</strong>
                        <small>PDF or text documents</small>
                        <Icon name="plus" className="size-4" />
                    </button>
                    <button type="button" disabled={busy} onClick={() => setAdding('text')}>
                        <span>
                            <Icon name="edit" className="size-5" />
                        </span>
                        <strong>Write text</strong>
                        <small>A few useful details</small>
                        <Icon name="plus" className="size-4" />
                    </button>
                    <button type="button" disabled={busy} onClick={() => setAdding('faq')}>
                        <span>
                            <Icon name="chat" className="size-5" />
                        </span>
                        <strong>Questions &amp; answers</strong>
                        <small>The things people ask most</small>
                        <Icon name="plus" className="size-4" />
                    </button>
                </div>
            )}
            <p className="knowledge-notice">PDF up to 10 MB · Text up to 2 MB. Ready sources are used in Test chat. You choose what goes public when you publish.</p>
            {website !== undefined && (
                <WebsiteSourceDialog
                    path={path}
                    sourceId={website ?? undefined}
                    readOnly={workspace.role === 'viewer'}
                    onClose={() => setWebsite(undefined)}
                    onChanged={() => {
                        void refresh().catch(() => setError('Refresh to see the website status.'));
                    }}
                />
            )}
            {adding && (
                <KnowledgeDialog title={adding === 'faq' ? 'Add a frequently asked question' : 'Add knowledge text'} onClose={() => setAdding(null)}>
                    <KnowledgeTextEditor
                        path={path}
                        mode={adding}
                        onCancel={() => setAdding(null)}
                        onSaved={() => {
                            setAdding(null);
                            void refresh().catch(() => setError('Saved. Refresh to see the latest status.'));
                        }}
                    />
                </KnowledgeDialog>
            )}
            {detail && (
                <KnowledgeSourceDetail
                    path={path}
                    source={detail}
                    readOnly={workspace.role === 'viewer'}
                    onClose={() => setDetail(null)}
                    onReplace={async (file, source) => {
                        setDetail(null);
                        await upload(file, source);
                    }}
                    onSaved={() => {
                        setDetail(null);
                        void refresh().catch(() => setError('Saved. Refresh to see the latest status.'));
                    }}
                />
            )}
            {error && (
                <div className="knowledge-error" role="alert">
                    {error}
                </div>
            )}
            {progress !== null && (
                <div className="panel knowledge-progress" role="status">
                    <span>{progress === 100 ? 'Saving your file…' : `Uploading · ${progress}%`}</span>
                    <progress max={100} value={progress} aria-label="File upload progress" />
                </div>
            )}
            <section className="panel bot-section knowledge-library">
                <div className="knowledge-list-heading">
                    <h2>
                        Sources <span className="knowledge-count">{sources.length}/100</span>
                    </h2>
                    <button
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => {
                            setError('');
                            void refresh().catch(() => setError('Unable to load sources. Please try again.'));
                        }}
                    >
                        Refresh
                    </button>
                </div>
                {sources.length > 0 && (
                    <div className="knowledge-library-toolbar">
                        <div className="knowledge-library-filters" role="group" aria-label="Source status">
                            {filters.map((item) => (
                                <button type="button" key={item.key} aria-pressed={filter === item.key} onClick={() => setFilter(item.key)}>
                                    {item.label}
                                    <span>{item.count}</span>
                                </button>
                            ))}
                        </div>
                        <label className="knowledge-library-search">
                            <Icon name="search" className="size-4" />
                            <span className="sr-only">Search sources</span>
                            <input className="form-input" type="search" placeholder="Find a source…" value={query} onChange={(event) => setQuery(event.target.value)} />
                        </label>
                    </div>
                )}
                {!sources.length ? (
                    <div className="knowledge-empty">
                        <h3>Give your assistant a starting point</h3>
                        <p>Add a product guide, company information or support document.</p>
                        <p>Use Upload a file, Write text, Add FAQ or Add website above to get started.</p>
                    </div>
                ) : (
                    <ul className="knowledge-list">
                        {visible.map((source) => (
                            <li key={source.id} className="knowledge-source">
                                <div className="knowledge-file-icon" aria-hidden="true">
                                    <Icon name={source.kind === 'website' ? 'globe' : 'book'} className="size-5" />
                                </div>
                                <div className="knowledge-source-content">
                                    <button
                                        className="knowledge-source-name"
                                        disabled={busy || source.state === 'deleting'}
                                        onClick={() => (source.kind === 'website' ? setWebsite(source.id) : setDetail(source))}
                                    >
                                        {source.name}
                                    </button>
                                    <span className="source-kind-label">
                                        {source.kind === 'pdf' ? 'PDF document' : source.kind === 'website' ? 'Website' : 'Text knowledge'}
                                        {source.activeRevision ? ` · Version ${source.activeRevision} active` : ' · Not ready for answers yet'}
                                    </span>
                                    <p>
                                        {source.job?.status === 'completed'
                                            ? source.kind === 'website'
                                                ? 'Website job finished · Open to review pages and sync outcomes'
                                                : 'Indexed · Ready for your assistant'
                                            : source.job?.error
                                              ? source.kind === 'website'
                                                  ? 'Open this website source to review the error and discover again.'
                                                  : (errors[source.job.error] ?? 'Processing could not finish. Try removing this source and uploading again.')
                                              : source.state === 'deleting'
                                                ? 'Private files are being removed.'
                                                : 'Your knowledge is being prepared automatically.'}
                                        {!!source.activeRevision && source.activeRevision !== source.revision && ' Your previous knowledge is still available.'}
                                    </p>
                                </div>
                                <span className={'knowledge-status ' + (source.job?.status === 'failed' ? 'is-error' : source.job?.status === 'completed' ? 'is-success' : '')}>{label(source)}</span>
                                {workspace.role !== 'viewer' && (
                                    <div className="knowledge-source-actions">
                                        {source.job?.canRetry && (
                                            <button className="btn btn-secondary" disabled={!!action || busy} onClick={() => void mutate(source, true)}>
                                                Retry
                                            </button>
                                        )}
                                        {source.state !== 'deleting' && (
                                            <button className="btn btn-secondary" disabled={!!action || busy} onClick={() => setRemoving(removing === source.id ? null : source.id)}>
                                                Remove
                                            </button>
                                        )}
                                    </div>
                                )}
                                {removing === source.id && (
                                    <div className="knowledge-confirm">
                                        <span>Remove this file from the source library?</span>
                                        <button className="btn btn-secondary" disabled={!!action} onClick={() => setRemoving(null)}>
                                            Cancel
                                        </button>
                                        <button className="btn btn-danger" disabled={!!action} onClick={() => void mutate(source, false)}>
                                            {action === source.id ? 'Removing…' : 'Remove file'}
                                        </button>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
                {sources.length > 0 && visible.length === 0 && (
                    <div className="knowledge-empty">
                        <h3>No matching sources</h3>
                        <p>Try another name or status.</p>
                        <button
                            className="btn btn-secondary"
                            onClick={() => {
                                setQuery('');
                                setFilter('all');
                            }}
                        >
                            Clear filters
                        </button>
                    </div>
                )}
            </section>
        </BotFrame>
    );
}
