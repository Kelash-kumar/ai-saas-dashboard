'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BotFrame } from './bot-frame';
import { ChatTranscript } from '@/components/chat/chat-transcript';
import { KnowledgeDialog } from './knowledge-dialog';
import { http, ApiError } from '@/lib/api/client';
import { sendChat } from '@/lib/api/send-chat';
import type { Chatbot } from '@/lib/chatbots/types';
import type { Workspace } from '@/lib/workspaces/types';
import type { ConversationDetail, ConversationMessage, ConversationSummary } from '@/lib/contracts/conversations.generated';
import type { Citation } from '@/lib/contracts/chat-v1.generated';
import type { SearchPassage } from '@/lib/knowledge/retrieval-types';

interface ConversationPage {
    items: ConversationSummary[];
    page: number;
    total: number;
    limit: number;
}
const active = ['pending', 'generating', 'cancelling'];
export function BotPlayground({ workspace, bot, initial }: { workspace: Workspace; bot: Chatbot; initial: ConversationPage }) {
    const [list, setList] = useState(initial),
        [channel, setChannel] = useState('');
    const [detail, setDetail] = useState<ConversationDetail | null>(null),
        [question, setQuestion] = useState('');
    const [busy, setBusy] = useState(false),
        [loading, setLoading] = useState(false),
        [error, setError] = useState('');
    const [retry, setRetry] = useState<{ requestId: string; message: string; conversationId: string } | null>(null);
    const [citation, setCitation] = useState<SearchPassage | null>(null),
        [citationError, setCitationError] = useState('');
    const selected = useRef<string | null>(null),
        stream = useRef<AbortController | null>(null),
        navigation = useRef<AbortController | null>(null),
        listRequest = useRef<AbortController | null>(null),
        citationRequest = useRef<AbortController | null>(null),
        mounted = useRef(true),
        busyRef = useRef(false),
        messagePane = useRef<HTMLDivElement | null>(null),
        composer = useRef<HTMLTextAreaElement | null>(null);
    const path = `/api/workspaces/${workspace.id}/bots/${bot.id}/conversations`;
    const editable = workspace.role !== 'viewer' && bot.status !== 'paused' && detail?.conversation.channel !== 'public';
    const last = detail?.messages.at(-1),
        running = !!last && active.includes(last.state);
    const conversationId = detail?.conversation.id;
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
            stream.current?.abort();
            navigation.current?.abort();
            listRequest.current?.abort();
            citationRequest.current?.abort();
        };
    }, []);
    useEffect(() => {
        const pane = messagePane.current;
        if (pane) pane.scrollTo({ top: pane.scrollHeight, behavior: 'smooth' });
    }, [last?.id, last?.content]);
    useEffect(() => {
        if (busy || !running || !conversationId) return;
        const request = new AbortController();
        let inFlight = false;
        const timer = setInterval(() => {
            if (inFlight) return;
            inFlight = true;
            void http
                .get<{ data: ConversationDetail }>(path + '/' + conversationId, { signal: request.signal, loading: false })
                .then((result) => {
                    if (!request.signal.aborted && selected.current === result.data.conversation.id) setDetail(result.data);
                })
                .catch(() => undefined)
                .finally(() => {
                    inFlight = false;
                });
        }, 2000);
        return () => {
            clearInterval(timer);
            request.abort();
        };
    }, [busy, running, conversationId, path]);
    async function refreshList(page = list.page, filter = channel) {
        listRequest.current?.abort();
        const request = new AbortController();
        listRequest.current = request;
        const params = new URLSearchParams({ page: String(page) });
        if (filter) params.set('channel', filter);
        try {
            const result = await http.get<{ data: ConversationPage }>(path + '?' + params, { loading: false, signal: request.signal });
            if (mounted.current && !request.signal.aborted) setList(result.data);
        } catch (cause) {
            if (!request.signal.aborted) throw cause;
        }
    }
    async function open(id: string) {
        if (busyRef.current) return;
        navigation.current?.abort();
        const request = new AbortController();
        navigation.current = request;
        selected.current = id;
        setLoading(true);
        setError('');
        setRetry(null);
        setCitation(null);
        try {
            const result = await http.get<{ data: ConversationDetail }>(path + '/' + id, { loading: false, signal: request.signal });
            if (!request.signal.aborted) setDetail(result.data);
        } catch (cause) {
            if (!request.signal.aborted) {
                selected.current = null;
                setDetail(null);
                setError(cause instanceof Error ? cause.message : 'Unable to load conversation.');
            }
        } finally {
            if (!request.signal.aborted) setLoading(false);
        }
    }
    function newChat() {
        if (busyRef.current) return;
        navigation.current?.abort();
        selected.current = null;
        setDetail(null);
        setQuestion('');
        setRetry(null);
        setError('');
        setLoading(false);
        composer.current?.focus();
    }
    async function generate(reconnect = false) {
        if (busyRef.current || !editable) return;
        const text = reconnect && retry ? retry.message : question.trim();
        if (!text) return;
        if (new TextEncoder().encode(text).length > 2000) {
            setError('Keep your question within 2,000 bytes.');
            return;
        }
        busyRef.current = true;
        setBusy(true);
        setError('');
        setRetry(null);
        const request = new AbortController();
        stream.current = request;
        let id = reconnect && retry ? retry.conversationId : selected.current;
        const requestId = reconnect && retry ? retry.requestId : crypto.randomUUID();
        let terminal = false;
        try {
            if (!id) {
                const next = crypto.randomUUID();
                const created = await http.post<{ data: { id: string } }>(path, { id: next }, { loading: false, signal: request.signal });
                id = created.data.id;
                selected.current = id;
            }
            const conversationId = id;
            const optimistic = (detail?.conversation.id === id ? detail.messages : []).filter((m) => m.requestId !== requestId);
            const turn = (optimistic.at(-1)?.turn ?? 0) + 1,
                now = new Date().toISOString();
            const user: ConversationMessage = {
                id: requestId + '-user',
                requestId,
                turn,
                role: 'user',
                content: text,
                state: 'completed',
                citations: [],
                modelKey: null,
                usageOperationId: null,
                errorCode: null,
                createdAt: now,
            };
            const assistant: ConversationMessage = { ...user, id: requestId + '-assistant', role: 'assistant', content: '', state: 'pending', modelKey: bot.modelKey };
            setDetail({
                conversation: { id: conversationId, channel: 'playground', title: text, createdAt: now, updatedAt: now, state: 'pending' },
                messages: [...optimistic, user, assistant],
                nextBeforeTurn: detail?.nextBeforeTurn ?? null,
            });
            setQuestion('');
            for await (const event of sendChat(path + '/' + conversationId + '/messages', { requestId, message: text }, request.signal)) {
                if (event.type === 'started') {
                    if (event.data.conversationId !== conversationId || event.data.requestId !== requestId) throw new Error('Unexpected chat request identity.');
                    setDetail((previous) =>
                        previous
                            ? { ...previous, messages: previous.messages.map((m) => (m.requestId === requestId && m.role === 'assistant' ? { ...m, content: '', state: 'generating' } : m)) }
                            : previous,
                    );
                } else if (event.type === 'delta')
                    setDetail((previous) =>
                        previous
                            ? {
                                  ...previous,
                                  messages: previous.messages.map((m) =>
                                      m.requestId === requestId && m.role === 'assistant' ? { ...m, content: m.content + event.data.text, state: 'generating' } : m,
                                  ),
                              }
                            : previous,
                    );
                else if (event.type === 'sources')
                    setDetail((previous) =>
                        previous
                            ? { ...previous, messages: previous.messages.map((m) => (m.requestId === requestId && m.role === 'assistant' ? { ...m, citations: event.data.citations } : m)) }
                            : previous,
                    );
                else if (event.type === 'done') {
                    terminal = true;
                    setDetail((previous) =>
                        previous
                            ? {
                                  ...previous,
                                  messages: previous.messages.map((m) =>
                                      m.requestId === requestId && m.role === 'assistant' ? { ...m, state: event.data.reason === 'cancelled' ? 'cancelled' : 'completed' } : m,
                                  ),
                              }
                            : previous,
                    );
                } else if (event.type === 'error') {
                    terminal = true;
                    setError(event.data.message);
                    setDetail((previous) =>
                        previous ? { ...previous, messages: previous.messages.map((m) => (m.requestId === requestId && m.role === 'assistant' ? { ...m, state: 'failed' } : m)) } : previous,
                    );
                }
            }
        } catch (cause) {
            if (mounted.current && !request.signal.aborted) {
                setError(cause instanceof Error ? cause.message : 'The response was interrupted.');
                if (id && !terminal) setRetry({ requestId, message: text, conversationId: id });
            }
        } finally {
            busyRef.current = false;
            if (mounted.current) {
                setBusy(false);
                if (id) {
                    try {
                        const saved = await http.get<{ data: ConversationDetail }>(path + '/' + id, { loading: false });
                        if (selected.current === id) setDetail(saved.data);
                    } catch {
                        if (request.signal.aborted) setError('Refresh this transcript to confirm the final response status.');
                    }
                }
                await refreshList().catch(() => undefined);
                composer.current?.focus();
            }
        }
    }
    function stop() {
        if (!detail) return;
        const requestId = detail.messages.at(-1)?.requestId;
        stream.current?.abort();
        if (requestId) void http.post(path + '/' + detail.conversation.id + '/requests/' + requestId + '/cancel', {}, { loading: false }).catch(() => undefined);
    }
    async function older() {
        if (!detail?.nextBeforeTurn) return;
        setLoading(true);
        try {
            const result = await http.get<{ data: ConversationDetail }>(path + '/' + detail.conversation.id + '?beforeTurn=' + detail.nextBeforeTurn, { loading: false });
            setDetail((previous) => {
                if (previous?.conversation.id !== result.data.conversation.id) return previous;
                const incoming = new Set(result.data.messages.map((m) => m.id));
                return {
                    ...previous,
                    messages: [...result.data.messages, ...previous.messages.filter((m) => !incoming.has(m.id))],
                    nextBeforeTurn: result.data.nextBeforeTurn,
                };
            });
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to load older messages.');
        } finally {
            setLoading(false);
        }
    }
    async function showCitation(source: Citation) {
        if (!source.citationId) return;
        citationRequest.current?.abort();
        const request = new AbortController();
        citationRequest.current = request;
        setCitationError('');
        try {
            const result = await http.get<{ data: SearchPassage }>(`/api/workspaces/${workspace.id}/bots/${bot.id}/retrieval/citations/` + encodeURIComponent(source.citationId), {
                signal: request.signal,
                loading: false,
            });
            if (!request.signal.aborted) setCitation({ ...result.data, reference: source.reference ?? 'Source', match: 'both' });
        } catch (cause) {
            if (!request.signal.aborted)
                setCitationError(
                    cause instanceof ApiError && cause.status === 404 ? 'This source version is no longer available.' : cause instanceof Error ? cause.message : 'Unable to open this source.',
                );
        }
    }
    return (
        <BotFrame workspace={workspace} bot={bot} active="playground">
            <div className="playground-heading">
                <div>
                    <span className="eyebrow">TEST YOUR ASSISTANT</span>
                    <h2>A quick chat. A better assistant.</h2>
                    <p>Try the questions your visitors would ask. This is a private test using your workspace credits.</p>
                </div>
                <Link href={'/w/' + workspace.id + '/usage'}>View usage &amp; limits</Link>
            </div>
            <div className="playground-layout">
                <aside className="panel conversation-sidebar">
                    <div className="conversation-sidebar-heading">
                        <h3>Conversations</h3>
                        <button className="btn btn-secondary" disabled={busy || workspace.role === 'viewer'} onClick={newChat}>
                            New chat
                        </button>
                    </div>
                    <label className="sr-only" htmlFor="conversation-channel">
                        Conversation channel
                    </label>
                    <select
                        id="conversation-channel"
                        className="form-input"
                        value={channel}
                        disabled={busy}
                        onChange={(event) => {
                            setChannel(event.target.value);
                            void refreshList(1, event.target.value).catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to filter conversations.'));
                        }}
                    >
                        <option value="">All channels</option>
                        <option value="playground">Playground</option>
                        <option value="public">Public</option>
                    </select>
                    <div className="conversation-list">
                        {list.items.length ? (
                            list.items.map((c) => (
                                <button className={detail?.conversation.id === c.id ? 'is-selected' : ''} disabled={busy || loading} key={c.id} onClick={() => void open(c.id)}>
                                    <strong>{c.title}</strong>
                                    <span>
                                        <i>{c.channel === 'playground' ? 'Playground' : 'Public'}</i>
                                        <time dateTime={c.updatedAt} title={'Updated ' + new Date(c.updatedAt).toISOString() + ' (UTC)'}>
                                            {new Date(c.updatedAt).toLocaleDateString('en', { timeZone: 'UTC', month: 'short', day: 'numeric' })}
                                        </time>
                                    </span>
                                </button>
                            ))
                        ) : (
                            <p>No conversations yet. Send your first question to begin.</p>
                        )}
                    </div>
                    {list.total > 30 && (
                        <div className="conversation-pagination">
                            <button
                                disabled={busy || list.page <= 1}
                                onClick={() => void refreshList(list.page - 1).catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load conversations.'))}
                            >
                                Previous
                            </button>
                            <span>
                                {list.page} / {Math.ceil(list.total / 30)}
                            </span>
                            <button
                                disabled={busy || list.page * 30 >= list.total}
                                onClick={() => void refreshList(list.page + 1).catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load conversations.'))}
                            >
                                Next
                            </button>
                        </div>
                    )}
                </aside>
                <section className="panel playground-chat">
                    <header className="playground-chat-header">
                        <div>
                            <strong>{bot.settings.identity.displayName || bot.name}</strong>
                            <span>{detail?.conversation.channel === 'public' ? 'Public conversation' : 'Private test chat'}</span>
                        </div>
                        <span className="knowledge-status">{busy ? 'Responding' : running ? 'Request running' : 'Private workspace'}</span>
                    </header>
                    {loading && !detail ? (
                        <div className="playground-empty" role="status">
                            Loading conversation…
                        </div>
                    ) : (
                        <div className="playground-messages" ref={messagePane}>
                            {detail?.nextBeforeTurn && (
                                <button className="btn btn-secondary" disabled={loading || busy} onClick={() => void older()}>
                                    Load earlier messages
                                </button>
                            )}
                            <ChatTranscript messages={detail?.messages ?? []} greeting={bot.settings.greeting} onCitation={(source) => void showCitation(source)} />
                        </div>
                    )}
                    {!detail?.messages.length && (
                        <div className="playground-suggestions">
                            <p>Try a visitor’s question</p>
                            {(bot.settings.widget.suggestedQuestions.length
                                ? bot.settings.widget.suggestedQuestions
                                : [
                                      { label: 'Start with the basics', message: 'What can you help me with?' },
                                      { label: 'Check your knowledge', message: 'What information do you have about this business?' },
                                      { label: 'Test an unknown answer', message: 'What should I do if you don’t have the answer?' },
                                  ]
                            ).map((s) => (
                                <button
                                    key={s.message}
                                    disabled={!editable || busy}
                                    onClick={() => {
                                        setQuestion(s.message);
                                        composer.current?.focus();
                                    }}
                                >
                                    {s.label || s.message}
                                </button>
                            ))}
                        </div>
                    )}
                    {error && (
                        <div className="knowledge-error" role="alert">
                            {error}
                            {retry && (
                                <button className="btn btn-secondary" disabled={busy} onClick={() => void generate(true)}>
                                    Reconnect to same request
                                </button>
                            )}
                        </div>
                    )}
                    {citationError && (
                        <p className="knowledge-error" role="alert">
                            {citationError}
                        </p>
                    )}
                    <form
                        className="playground-composer"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void generate();
                        }}
                    >
                        <label className="sr-only" htmlFor="playground-question">
                            Your question
                        </label>
                        <textarea
                            ref={composer}
                            id="playground-question"
                            className="form-input"
                            rows={2}
                            value={question}
                            maxLength={500}
                            disabled={!editable || busy || running || loading}
                            placeholder={
                                editable
                                    ? 'Ask a question about your knowledge…'
                                    : workspace.role === 'viewer'
                                      ? 'Owner or editor access is required to send messages.'
                                      : bot.status === 'paused'
                                        ? 'Resume this chatbot to use the playground.'
                                        : 'Public transcripts are read-only here.'
                            }
                            onChange={(event) => setQuestion(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                                    event.preventDefault();
                                    if (!busy && !running) void generate();
                                }
                            }}
                        />
                        <div>
                            <span>{bot.settings.widget.disclosure}</span>
                            {busy || running ? (
                                <button type="button" className="btn btn-secondary" onClick={stop}>
                                    Stop response
                                </button>
                            ) : (
                                <button className="btn btn-primary" disabled={!editable || !question.trim() || loading}>
                                    Send message
                                </button>
                            )}
                        </div>
                    </form>
                </section>
            </div>
            {citation && (
                <KnowledgeDialog title={citation.label} onClose={() => setCitation(null)}>
                    <div className="space-y-4">
                        <p className="text-sm text-gray-500">
                            {citation.reference} · {citation.url ? 'Website page' : 'Page ' + citation.page} · Revision {citation.revision}
                        </p>
                        {citation.url && (
                            <a className="break-all text-primary" href={citation.url} target="_blank" rel="noopener noreferrer">
                                Open original page: {citation.url}
                            </a>
                        )}
                        <p className="whitespace-pre-wrap">{citation.content}</p>
                    </div>
                </KnowledgeDialog>
            )}
        </BotFrame>
    );
}
