'use client';
import { useEffect, useState } from 'react';
import { http } from '@/lib/api/client';
import type { KnowledgeDetail, KnowledgeSource } from '@/lib/knowledge/types';
import { KnowledgeDialog } from './knowledge-dialog';
import { KnowledgeTextEditor } from './knowledge-text-editor';

export function KnowledgeSourceDetail({
    path,
    source,
    readOnly,
    onClose,
    onSaved,
    onReplace,
}: {
    path: string;
    source: KnowledgeSource;
    readOnly: boolean;
    onClose: () => void;
    onSaved: () => void;
    onReplace: (file: File, source: KnowledgeSource) => Promise<void>;
}) {
    const [detail, setDetail] = useState<KnowledgeDetail | null>(null);
    const [error, setError] = useState('');
    const [tab, setTab] = useState<'preview' | 'edit' | 'replace'>('preview');
    const [busy, setBusy] = useState(false);
    const [query, setQuery] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        void http
            .get<{ data: KnowledgeDetail }>(path + '/' + source.id, { loading: false, signal: controller.signal })
            .then((result) => setDetail(result.data))
            .catch((cause) => {
                if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load source.');
            });
        return () => controller.abort();
    }, [path, source.id]);
    const editable = detail?.job && ['completed', 'failed', 'cancelled'].includes(detail.job.status);
    return (
        <KnowledgeDialog
            title={source.name}
            onClose={() => {
                if (!busy) onClose();
            }}
        >
            {error && (
                <div className="knowledge-error" role="alert">
                    {error}
                </div>
            )}
            {!detail && !error && <p role="status">Loading source…</p>}
            {detail && (
                <>
                    <div className="knowledge-detail-meta">
                        <span>{detail.kind.toUpperCase()}</span>
                        <span>{detail.chunkCount} indexed passages</span>
                        <span>{detail.activeRevision ? `Active version ${detail.activeRevision}` : 'Not indexed yet'}</span>
                    </div>
                    <nav className="knowledge-detail-tabs" aria-label="Source options">
                        <button className="btn btn-secondary" aria-pressed={tab === 'preview'} onClick={() => setTab('preview')}>
                            Preview
                        </button>
                        {!readOnly && editable && (
                            <>
                                {detail.kind === 'text' && detail.content !== null && (
                                    <button className="btn btn-secondary" aria-pressed={tab === 'edit'} onClick={() => setTab('edit')}>
                                        Edit text
                                    </button>
                                )}
                                <button className="btn btn-secondary" aria-pressed={tab === 'replace'} onClick={() => setTab('replace')}>
                                    Replace file
                                </button>
                            </>
                        )}
                    </nav>
                    {tab === 'edit' ? (
                        <KnowledgeTextEditor path={path} initial={detail} onSaved={onSaved} onCancel={() => setTab('preview')} />
                    ) : tab === 'replace' ? (
                        <div className="knowledge-replace">
                            <p>Upload an updated PDF or text file. Your current knowledge stays available until the new file is successfully indexed.</p>
                            <label className="knowledge-file-label">
                                Replacement file
                                <input
                                    type="file"
                                    accept=".pdf,.txt"
                                    disabled={busy}
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        if (file) {
                                            setBusy(true);
                                            void onReplace(file, { ...source, revision: detail.revision }).finally(() => setBusy(false));
                                        }
                                    }}
                                />
                            </label>
                            <p className="knowledge-editor-hint">PDF: up to 10 MB and 100 pages · Text: up to 2 MB</p>
                            {busy && <p role="status">Uploading replacement…</p>}
                        </div>
                    ) : (
                        <div className="knowledge-preview">
                            {detail.chunks.length > 0 && (
                                <label className="passage-search">
                                    <span className="form-label">Find in indexed passages</span>
                                    <input type="search" className="form-input" placeholder="Search the available passages…" value={query} onChange={(event) => setQuery(event.target.value)} />
                                </label>
                            )}
                            {!!detail.activeRevision && detail.activeRevision !== detail.revision && (
                                <p className="knowledge-notice">Showing the working version. The latest update has not replaced it yet.</p>
                            )}
                            {detail.chunks.length ? (
                                <>
                                    <p className="knowledge-editor-hint">Indexed passages are shown below with their original page numbers.</p>
                                    {detail.chunks
                                        .filter((chunk) => chunk.content.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
                                        .map((chunk) => (
                                            <article key={chunk.ordinal}>
                                                <h3>
                                                    Passage {chunk.ordinal + 1} · Page {chunk.page}
                                                </h3>
                                                <p>{chunk.content}</p>
                                            </article>
                                        ))}
                                    {query.trim() && !detail.chunks.some((chunk) => chunk.content.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) && (
                                        <p>No matches in the loaded passages. Try a different word.</p>
                                    )}
                                    {detail.chunkCount > detail.chunks.length && (
                                        <p>
                                            Showing the first {detail.chunks.length} of {detail.chunkCount} passages.
                                        </p>
                                    )}
                                </>
                            ) : (
                                <>
                                    <p>No indexed passages yet. Check the source status for progress or errors.</p>
                                    {detail.content && <pre>{detail.content}</pre>}
                                </>
                            )}
                        </div>
                    )}
                </>
            )}
        </KnowledgeDialog>
    );
}
