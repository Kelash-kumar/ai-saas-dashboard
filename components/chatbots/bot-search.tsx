'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BotFrame } from './bot-frame';
import { KnowledgeDialog } from './knowledge-dialog';
import { http, ApiError } from '@/lib/api/client';
import type { Workspace } from '@/lib/workspaces/types';
import type { Chatbot } from '@/lib/chatbots/types';
import type { KnowledgeSearchResult, SearchPassage } from '@/lib/knowledge/retrieval-types';

export function BotSearch({ workspace, bot }: { workspace: Workspace; bot: Chatbot }) {
    const [query, setQuery] = useState('');
    const [mode, setMode] = useState<'keyword' | 'hybrid'>('keyword');
    const [result, setResult] = useState<KnowledgeSearchResult | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [citation, setCitation] = useState<SearchPassage | null>(null);
    const [citationError, setCitationError] = useState('');
    const [opening, setOpening] = useState<string | null>(null);
    const controller = useRef<AbortController | null>(null);
    const identity = useRef<{ query: string; id: string } | null>(null);
    const citationController = useRef<AbortController | null>(null);
    const path = `/api/workspaces/${workspace.id}/bots/${bot.id}/retrieval`;
    useEffect(
        () => () => {
            controller.current?.abort();
            citationController.current?.abort();
        },
        [],
    );
    async function search(event: React.FormEvent) {
        event.preventDefault();
        if (!query.trim()) return;
        controller.current?.abort();
        citationController.current?.abort();
        setOpening(null);
        const request = new AbortController();
        controller.current = request;
        setBusy(true);
        setError('');
        setCitation(null);
        setCitationError('');
        setResult(null);
        try {
            if (identity.current?.query !== query.trim()) identity.current = { query: query.trim(), id: crypto.randomUUID() };
            const response = await http.post<{ data: KnowledgeSearchResult }>(
                path + '/search',
                { query: query.trim(), mode, requestId: identity.current.id },
                { loading: false, signal: request.signal, timeoutMs: 30000 },
            );
            if (response.data.mode === 'hybrid') identity.current = null;
            if (!request.signal.aborted) setResult(response.data);
        } catch (cause) {
            if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to search knowledge.');
        } finally {
            if (!request.signal.aborted) setBusy(false);
        }
    }
    async function openCitation(passage: SearchPassage) {
        citationController.current?.abort();
        const request = new AbortController();
        citationController.current = request;
        setOpening(passage.citationId);
        setCitationError('');
        try {
            const response = await http.get<{ data: SearchPassage }>(path + '/citations/' + encodeURIComponent(passage.citationId), { loading: false, signal: request.signal });
            if (!request.signal.aborted) setCitation({ ...response.data, reference: passage.reference, match: passage.match });
        } catch (cause) {
            if (!request.signal.aborted)
                setCitationError(
                    cause instanceof ApiError && cause.status === 404
                        ? 'This source passage is no longer available. Search again for the current knowledge.'
                        : cause instanceof Error
                          ? cause.message
                          : 'This source passage is no longer available. Search again.',
                );
        } finally {
            if (!request.signal.aborted) setOpening(null);
        }
    }
    return (
        <BotFrame workspace={workspace} bot={bot} active="search">
            <section className="panel bot-section knowledge-search-heading">
                <span className="eyebrow">SEARCH PREVIEW</span>
                <h2>Find the knowledge behind an answer.</h2>
                <p>Check which passages your assistant can use. Results come from this chatbot’s active sources.</p>
                <form className="knowledge-search-form" onSubmit={(event) => void search(event)}>
                    <label htmlFor="knowledge-question">Question or search terms</label>
                    <div className="knowledge-search-input">
                        <input
                            id="knowledge-question"
                            className="form-input"
                            value={query}
                            maxLength={500}
                            required
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="For example: What is our refund policy?"
                        />
                        <button className="btn btn-primary" disabled={busy || !query.trim()}>
                            {busy ? 'Searching…' : 'Search knowledge'}
                        </button>
                    </div>
                    <div className="knowledge-search-controls">
                        <div className="knowledge-search-method">
                            <label htmlFor="knowledge-search-mode">Search method</label>
                            <select id="knowledge-search-mode" className="form-input" value={mode} onChange={(event) => setMode(event.target.value as 'keyword' | 'hybrid')}>
                                <option value="keyword">Keyword search</option>
                                <option value="hybrid">Keyword + semantic search</option>
                            </select>
                        </div>
                        <p>Keyword search works without an AI request. Semantic search also looks for related meaning.</p>
                    </div>
                </form>
            </section>
            {error && (
                <div className="knowledge-error" role="alert">
                    {error}
                </div>
            )}
            {busy && (
                <div className="panel knowledge-search-empty" role="status">
                    Finding relevant passages…
                </div>
            )}
            {!busy && !result && !error && (
                <section className="panel knowledge-search-empty">
                    <h3>Start with a real customer question</h3>
                    <p>Try a policy, product code or FAQ. You’ll see matching passages and their source references.</p>
                    <Link href={`/w/${workspace.id}/bots/${bot.id}/knowledge`}>Manage knowledge →</Link>
                </section>
            )}
            {result && (
                <div aria-live="polite">
                    {result.warning && (
                        <p className="knowledge-notice" role="status">
                            {result.warning.startsWith('USAGE_')
                                ? result.warning === 'USAGE_BUDGET_EXCEEDED'
                                    ? 'Your spending limit prevents semantic search. Review Usage & limits. These results use keyword search.'
                                    : result.warning === 'USAGE_UNCERTAIN'
                                      ? 'The previous AI request needs receipt review; credits remain held. These results use keyword search.'
                                      : 'The AI request is running or a request limit was reached. Try again shortly. These results use keyword search.'
                                : result.warning === 'SEMANTIC_NOT_CONFIGURED'
                                  ? 'Semantic search is not configured. These results use keyword search.'
                                  : 'Semantic search is temporarily unavailable. These results use keyword search.'}
                        </p>
                    )}
                    <div className="knowledge-search-results-heading">
                        <h2>{result.passages.length ? `${result.passages.length} relevant passage${result.passages.length === 1 ? '' : 's'}` : 'No matching passages'}</h2>
                        <span>
                            {result.indexedSources} indexed source{result.indexedSources === 1 ? '' : 's'} · {result.mode === 'hybrid' ? 'Hybrid search' : 'Keyword search'}
                        </span>
                    </div>
                    <p className="knowledge-search-disclaimer">Search results are source excerpts, not generated answers. A related passage may not fully answer your question.</p>
                    {citationError && (
                        <div className="knowledge-error" role="alert">
                            {citationError}
                        </div>
                    )}
                    {!result.passages.length ? (
                        <section className="panel knowledge-search-empty">
                            <h3>{result.emptyReason === 'no_indexed_sources' ? 'Add ready knowledge first' : 'Try a more specific question'}</h3>
                            <p>
                                {result.emptyReason === 'no_indexed_sources'
                                    ? 'Upload documents or add text, then wait for the source status to become Ready.'
                                    : 'Use a product name, exact code or a shorter phrase. Add a source if this information is missing.'}
                            </p>
                            <Link href={`/w/${workspace.id}/bots/${bot.id}/knowledge`}>Open source library →</Link>
                        </section>
                    ) : (
                        <ol className="knowledge-search-results">
                            {result.passages.map((passage) => (
                                <li className="panel knowledge-search-result" key={passage.citationId}>
                                    <header>
                                        <div className="knowledge-search-reference">{passage.reference}</div>
                                        <div>
                                            <h3>{passage.label}</h3>
                                            <p>
                                                {passage.kind === 'pdf' ? `Page ${passage.page} · ` : ''}Passage {passage.ordinal + 1} · Version {passage.revision}
                                            </p>
                                        </div>
                                        <span className="knowledge-status">{passage.match === 'both' ? 'Text + meaning' : passage.match === 'semantic' ? 'Related meaning' : 'Text match'}</span>
                                    </header>
                                    <p className="knowledge-search-excerpt" dir="auto">
                                        {passage.content}
                                    </p>
                                    <footer>
                                        <span>Source reference [{passage.reference}]</span>
                                        <button className="btn btn-secondary" disabled={!!opening} onClick={() => void openCitation(passage)}>
                                            {opening === passage.citationId ? 'Opening…' : 'View source passage'}
                                        </button>
                                    </footer>
                                </li>
                            ))}
                        </ol>
                    )}
                </div>
            )}
            {citation && (
                <KnowledgeDialog title={citation.label} onClose={() => setCitation(null)}>
                    <div className="knowledge-detail-meta">
                        <span>{citation.kind.toUpperCase()}</span>
                        <span>Version {citation.revision}</span>
                        {citation.kind === 'pdf' && <span>Page {citation.page}</span>}
                        <span>Passage {citation.ordinal + 1}</span>
                    </div>
                    {citation.url && (
                        <a className="break-all text-primary" href={citation.url} target="_blank" rel="noopener noreferrer">
                            Open original page: {citation.url}
                        </a>
                    )}
                    <p className="knowledge-search-excerpt" dir="auto">
                        {citation.content}
                    </p>
                    <p className="knowledge-editor-hint">This passage was checked against the current active source when opened.</p>
                </KnowledgeDialog>
            )}
        </BotFrame>
    );
}
