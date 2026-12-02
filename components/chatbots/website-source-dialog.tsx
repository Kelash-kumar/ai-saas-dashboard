'use client';
import { useCallback, useEffect, useState } from 'react';
import { http } from '@/lib/api/client';
import { KnowledgeDialog } from './knowledge-dialog';
import type { WebsiteDetail } from '@/lib/contracts/website.generated';
const errors: Record<string, string> = {
    WEBSITE_BLOCKED_URL: 'This URL resolves to a private or restricted network. Use a public website.',
    WEBSITE_ROBOTS_UNAVAILABLE: 'The website’s robots policy could not be read. Discovery stopped safely.',
    WEBSITE_ROBOTS_DELAY: 'This website requests a crawl delay above the supported 10 seconds. Use a text or PDF export instead.',
    WEBSITE_ROBOTS_BLOCKED: 'The website does not allow this page to be crawled.',
    WEBSITE_REDIRECT_BLOCKED: 'A redirect left this website or exceeded the redirect limit. Use the final public URL.',
    WEBSITE_NO_PAGES: 'No usable pages were found. Previous knowledge remains available. Check the website and discover again.',
    WEBSITE_PAGE_TOO_LARGE: 'This page exceeds the text or download limit.',
    WEBSITE_FETCH_FAILED: 'The page could not be downloaded. Discover again to retry.',
    WEBSITE_EMPTY_PAGE: 'No readable page text was found. This page may need JavaScript.',
    WEBSITE_NOT_HTML: 'Only HTML pages can be indexed here.',
    EMBEDDING_NOT_CONFIGURED: 'Ask your administrator to configure embeddings, then discover and index again.',
    USAGE_BUDGET_EXCEEDED: 'Indexing needs more credits. Review Usage & limits, then discover and index again.',
};
export function WebsiteSourceDialog({ path, sourceId, readOnly, onClose, onChanged }: { path: string; sourceId?: string; readOnly: boolean; onClose: () => void; onChanged: () => void }) {
    const [data, setData] = useState<WebsiteDetail | null>(null),
        [url, setUrl] = useState(''),
        [include, setInclude] = useState(''),
        [exclude, setExclude] = useState('/login\n/logout\n/admin\n/wp-admin\n/cart\n/checkout\n/account'),
        [cap, setCap] = useState(10);
    const [selection, setSelected] = useState<string[] | null>(null),
        [confirmed, setConfirmed] = useState(false),
        [busy, setBusy] = useState(false),
        [error, setError] = useState(''),
        [query, setQuery] = useState('');
    const options = data?.manifest?.phase === 'discovery' ? data.manifest.urls : [];
    const selected = selection ?? (data?.config.selectedUrls?.length ? data.config.selectedUrls.filter((u) => options.includes(u)) : options.slice(0, data?.config.maximumPages ?? 10));
    const reload = useCallback(
        async (signal?: AbortSignal) => {
            if (!sourceId) return;
            const result = await http.get<{ data: WebsiteDetail }>(path + '/' + sourceId + '/website', { loading: false, signal });
            if (signal?.aborted) return;
            setData(result.data);
        },
        [path, sourceId],
    );
    useEffect(() => {
        if (!sourceId) return;
        const controller = new AbortController();
        void http
            .get<{ data: WebsiteDetail }>(path + '/' + sourceId + '/website', { signal: controller.signal, loading: false })
            .then((result) => {
                if (!controller.signal.aborted) setData(result.data);
            })
            .catch((cause) => {
                if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load website.');
            });
        return () => controller.abort();
    }, [path, sourceId]);
    const status = data?.job.status,
        pending = !!status && ['queued', 'running', 'retry'].includes(status);
    useEffect(() => {
        if (!pending) return;
        const controller = new AbortController();
        let running = false;
        const timer = setInterval(() => {
            if (running) return;
            running = true;
            void reload(controller.signal)
                .catch(() => undefined)
                .finally(() => {
                    running = false;
                });
        }, 2500);
        return () => {
            clearInterval(timer);
            controller.abort();
        };
    }, [pending, reload]);
    async function create(event: React.FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await http.post(
                path + '/website',
                {
                    url: url.trim().match(/^https?:\/\//i) ? url.trim() : 'https://' + url.trim(),
                    includePaths: include
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    excludePaths: exclude
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    maximumPages: cap,
                },
                { loading: false },
            );
            onChanged();
            onClose();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to add website.');
        } finally {
            setBusy(false);
        }
    }
    async function act(operation: 'discover' | 'select') {
        if (!data || !sourceId) return;
        setBusy(true);
        setError('');
        try {
            await http.post(
                path + '/' + sourceId + '/website/' + operation,
                { expectedRevision: data.revision, ...(operation === 'select' ? { urls: selected, confirmRemovals: confirmed } : {}) },
                { loading: false },
            );
            setSelected(null);
            setConfirmed(false);
            await reload();
            onChanged();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to queue website work.');
        } finally {
            setBusy(false);
        }
    }
    const removals = data?.activeUrls.filter((u) => !selected.includes(u)) ?? [];
    return (
        <KnowledgeDialog title={sourceId ? 'Website knowledge' : 'Add a website'} onClose={onClose}>
            <div className="website-dialog-body">
                <ol className="website-setup-steps" aria-label="Website setup">
                    <li aria-current={!sourceId ? 'step' : undefined}>
                        <span>1</span>Add website
                    </li>
                    <li aria-current={sourceId && !data?.activeUrls.length ? 'step' : undefined}>
                        <span>2</span>Choose pages
                    </li>
                    <li aria-current={data?.activeUrls.length ? 'step' : undefined}>
                        <span>3</span>Ready for answers
                    </li>
                </ol>
                <p className="knowledge-notice">Add your help center, product pages or public documentation. You’ll choose which pages to include before indexing.</p>
                {error && (
                    <p className="knowledge-error" role="alert">
                        {error}
                    </p>
                )}
                {!sourceId ? (
                    <form onSubmit={(event) => void create(event)} className="website-create">
                        <fieldset disabled={busy}>
                            <label className="form-label" htmlFor="website-url">
                                Website URL
                            </label>
                            <input id="website-url" className="form-input" required maxLength={2048} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/help" />
                            <p className="bot-field-hint">Use a public website. Pages that require login or JavaScript cannot be imported.</p>
                            <label className="form-label" htmlFor="website-cap">
                                Maximum pages to index
                            </label>
                            <input id="website-cap" className="form-input" type="number" min={1} max={20} required value={cap} onChange={(e) => setCap(Number(e.target.value))} />
                            <p className="bot-field-hint">Start small: up to 20 pages per source. AI indexing uses workspace credits.</p>
                            <details>
                                <summary>Page path rules</summary>
                                <label className="form-label" htmlFor="website-includes">
                                    Include path prefixes (one per line; blank includes all)
                                </label>
                                <textarea id="website-includes" className="form-input" value={include} onChange={(e) => setInclude(e.target.value)} placeholder="/help" />
                                <label className="form-label" htmlFor="website-excludes">
                                    Exclude path prefixes (one per line)
                                </label>
                                <textarea id="website-excludes" className="form-input" value={exclude} onChange={(e) => setExclude(e.target.value)} rows={5} />
                            </details>
                        </fieldset>
                        <div className="website-actions">
                            <button className="btn btn-secondary" type="button" onClick={onClose} disabled={busy}>
                                Cancel
                            </button>
                            <button className="btn btn-primary" disabled={busy}>
                                {busy ? 'Queueing…' : 'Discover pages'}
                            </button>
                        </div>
                    </form>
                ) : !data ? (
                    <p role="status">Loading website…</p>
                ) : (
                    <>
                        <div className="website-summary">
                            <strong className="website-url">{data.config.url}</strong>
                            <span className="knowledge-status">
                                {pending
                                    ? data.job.profile === 'website-discovery-v1'
                                        ? 'Discovering'
                                        : 'Indexing'
                                    : data.job.status === 'failed'
                                      ? 'Needs attention'
                                      : data.manifest?.phase === 'discovery'
                                        ? 'Select pages'
                                        : 'Sync finished'}
                            </span>
                        </div>
                        <p className="bot-field-hint">
                            Up to {data.config.maximumPages} selected pages. Same website only. {data.activeUrls.length} {data.activeUrls.length === 1 ? 'page' : 'pages'} currently available to your
                            assistant.
                        </p>
                        {data.job.error && (
                            <p className="knowledge-error" role="alert">
                                {errors[data.job.error] ?? 'The website job could not finish. Discover again to retry. Your previous knowledge stays available.'}
                            </p>
                        )}
                        {pending && (
                            <p className="knowledge-notice" role="status">
                                The background worker is processing this website. You can close this panel; the job will continue.
                            </p>
                        )}
                        {options.length > 0 && !pending && (
                            <section>
                                <h3>Choose pages</h3>
                                <p>
                                    {selected.length} / {data.config.maximumPages} selected
                                </p>
                                <label className="form-label" htmlFor="website-filter">
                                    Filter pages
                                </label>
                                <input id="website-filter" className="form-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search URL…" />
                                <div className="website-page-list">
                                    {options
                                        .filter((u) => u.toLowerCase().includes(query.toLowerCase()))
                                        .map((u) => (
                                            <label key={u}>
                                                <input
                                                    type="checkbox"
                                                    checked={selected.includes(u)}
                                                    disabled={readOnly || busy || (!selected.includes(u) && selected.length >= data.config.maximumPages)}
                                                    onChange={(e) => {
                                                        setSelected(e.target.checked ? [...selected, u] : selected.filter((p) => p !== u));
                                                        setConfirmed(false);
                                                    }}
                                                />
                                                <span>
                                                    {u}
                                                    {data.activeUrls.includes(u) && <small>Currently indexed</small>}
                                                </span>
                                            </label>
                                        ))}
                                </div>
                                {removals.length > 0 && (
                                    <div className="website-removals">
                                        <strong>
                                            {removals.length} indexed {removals.length === 1 ? 'page' : 'pages'} will be removed after a successful sync
                                        </strong>
                                        <ul>
                                            {removals.map((u) => (
                                                <li key={u}>{u}</li>
                                            ))}
                                        </ul>
                                        {!readOnly && (
                                            <label>
                                                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> Confirm these removals
                                            </label>
                                        )}
                                    </div>
                                )}
                                {!readOnly && (
                                    <button className="btn btn-primary" disabled={busy || !selected.length || (!!removals.length && !confirmed)} onClick={() => void act('select')}>
                                        {busy ? 'Queueing…' : 'Index selected pages'}
                                    </button>
                                )}
                            </section>
                        )}
                        {!!data.manifest?.warnings.length && <p className="knowledge-notice">Some discovery resources could not be read. Select from the pages found, or discover again.</p>}
                        {!!data.manifest?.outcomes.length && (
                            <section>
                                <h3>Last sync outcomes</h3>
                                <ul className="website-outcomes">
                                    {data.manifest.outcomes.map((p) => (
                                        <li key={p.url}>
                                            <span className="website-url">{p.url}</span>
                                            <strong>{p.status === 'retained' ? 'Previous knowledge kept' : p.status === 'duplicate' ? 'Duplicate content skipped' : p.status}</strong>
                                            {p.error && <small>{errors[p.error] ?? 'This page could not be updated. Check its URL, access policy and available credits.'}</small>}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                        {!readOnly && !pending && (
                            <div className="website-actions">
                                <button className="btn btn-secondary" disabled={busy} onClick={() => void act('discover')}>
                                    Discover again / refresh website
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </KnowledgeDialog>
    );
}
