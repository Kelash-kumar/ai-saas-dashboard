'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { ChatTranscript } from './chat-transcript';
import { readChatEvents } from '@/lib/api/chat-stream';
import type { PublicChatConfig } from '@/lib/chatbots/public-types';
import type { ConversationDetail, ConversationMessage } from '@/lib/contracts/conversations.generated';
type Session = { id: string; key: string; token?: string; expires?: number };
type Pending = { requestId: string; message: string };
export function PublicChat({ botId, parentOrigin, nonce }: { botId: string; parentOrigin?: string; nonce?: string }) {
    const [config, setConfig] = useState<PublicChatConfig | null>(null),
        [ready, setReady] = useState(!parentOrigin),
        [unavailable, setUnavailable] = useState(false),
        [error, setError] = useState('');
    const [messages, setMessages] = useState<ConversationMessage[]>([]),
        [question, setQuestion] = useState(''),
        [busy, setBusy] = useState(false),
        [beforeTurn, setBeforeTurn] = useState<number | null>(null),
        [loadingOlder, setLoadingOlder] = useState(false),
        [retry, setRetry] = useState<Pending | null>(null);
    const session = useRef<Session | null>(null),
        stream = useRef<AbortController | null>(null),
        running = useRef(false),
        pane = useRef<HTMLDivElement>(null),
        mounted = useRef(true),
        earliestTurn = useRef<number | undefined>(undefined),
        configVersion = useRef<number | undefined>(undefined),
        preserveScroll = useRef<{ height: number; top: number } | null>(null),
        activeRequest = useRef<string | null>(null);
    const origin = parentOrigin ?? (typeof window !== 'undefined' ? window.location.origin : '');
    const path = `/api/public-chat/${botId}`;
    const storageKey = `ai-chat-v1:${botId}:${origin}`;
    const endpoint = useCallback(
        (suffix: string, before?: number) => `${path}/${suffix}?${new URLSearchParams({ origin, ...(before === undefined ? {} : { beforeTurn: String(before) }) })}`,
        [path, origin],
    );
    const request = useCallback(
        async (suffix: string, body?: unknown, token?: string, signal?: AbortSignal, before?: number) => {
            const response = await fetch(endpoint(suffix, before), {
                method: body === undefined ? 'GET' : 'POST',
                credentials: 'omit',
                cache: 'no-store',
                signal: signal ?? AbortSignal.timeout(12000),
                headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
                body: body === undefined ? undefined : JSON.stringify(body),
            });
            if (!response.ok) {
                const e = (await response.json().catch(() => null)) as { message?: unknown } | null;
                const wait = Number(response.headers.get('retry-after'));
                throw new Error(
                    (typeof e?.message === 'string' ? e.message : 'Chat is currently unavailable.') + (response.status === 429 && wait > 0 && wait <= 3600 ? ` Try again in ${wait} seconds.` : ''),
                );
            }
            return response;
        },
        [endpoint],
    );
    const applyDetail = useCallback((data: ConversationDetail, older = false) => {
        const first = data.messages[0]?.turn ?? 1001;
        if (older || earliestTurn.current === undefined || first <= earliestTurn.current) setBeforeTurn(data.nextBeforeTurn);
        earliestTurn.current = Math.min(earliestTurn.current ?? 1001, first);
        setMessages((previous) => {
            if (!older) return [...previous.filter((m) => m.turn < first), ...data.messages];
            const existing = new Set(previous.map((m) => `${m.requestId}:${m.role}`));
            return [...data.messages.filter((m) => !existing.has(`${m.requestId}:${m.role}`)), ...previous];
        });
    }, []);
    const connect = useCallback(async () => {
        let s = session.current;
        if (!s) {
            let saved: unknown = null;
            try {
                saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null');
            } catch {}
            if (
                saved &&
                typeof saved === 'object' &&
                'id' in saved &&
                'key' in saved &&
                typeof saved.id === 'string' &&
                typeof saved.key === 'string' &&
                /^[0-9a-f-]{36}$/i.test(saved.id) &&
                /^[0-9a-f]{64}$/.test(saved.key)
            )
                s = { id: saved.id, key: saved.key };
            else s = { id: crypto.randomUUID(), key: Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) => v.toString(16).padStart(2, '0')).join('') };
            session.current = s;
            try {
                sessionStorage.setItem(storageKey, JSON.stringify({ id: s.id, key: s.key }));
            } catch {}
        }
        if (!s.token || !s.expires || s.expires < Date.now() / 1000 + 90) {
            const { data } = (await (await request('sessions', { conversationId: s.id, sessionKey: s.key, origin })).json()) as { data: { token: string; expiresAt: number } };
            s.token = data.token;
            s.expires = data.expiresAt;
        }
        return s;
    }, [origin, request, storageKey]);
    useEffect(() => {
        mounted.current = true;
        const abort = new AbortController();
        let loading = false;
        const load = async () => {
            if (loading) return;
            loading = true;
            try {
                const { data } = (await (await request('config', undefined, undefined, abort.signal)).json()) as { data: PublicChatConfig };
                if (abort.signal.aborted) return;
                if (configVersion.current !== undefined && configVersion.current !== data.version && session.current) {
                    session.current.token = undefined;
                    stream.current?.abort();
                }
                configVersion.current = data.version;
                setConfig(data);
                setUnavailable(!data.available);
                if (!data.available) stream.current?.abort();
            } catch (e) {
                if (!abort.signal.aborted) {
                    setUnavailable(true);
                    setError(e instanceof Error ? e.message : 'Chatbot is unavailable.');
                    stream.current?.abort();
                }
            } finally {
                loading = false;
            }
        };
        void load();
        const timer = setInterval(() => void load(), 10000);
        return () => {
            mounted.current = false;
            abort.abort();
            stream.current?.abort();
            clearInterval(timer);
        };
    }, [request]);
    useEffect(() => {
        if (!parentOrigin) return;
        if (!nonce || !/^[0-9a-f]{32,64}$/.test(nonce) || window.parent === window) return;
        const receive = (event: MessageEvent) => {
            const d = event.data;
            if (event.source !== window.parent || event.origin !== parentOrigin || !d || d.protocol !== 'ai-chat-v1' || d.botId !== botId || d.nonce !== nonce) return;
            if (d.type === 'init') setReady(true);
        };
        window.addEventListener('message', receive);
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') window.parent.postMessage({ protocol: 'ai-chat-v1', type: 'close', botId, nonce }, parentOrigin);
        };
        window.addEventListener('keydown', escape);
        window.parent.postMessage({ protocol: 'ai-chat-v1', type: 'ready', botId, nonce }, parentOrigin);
        return () => {
            window.removeEventListener('message', receive);
            window.removeEventListener('keydown', escape);
        };
    }, [parentOrigin, nonce, botId]);
    useEffect(() => {
        if (!ready) return;
        let resume = false;
        try {
            resume = !!sessionStorage.getItem(storageKey);
        } catch {}
        if (!resume) return;
        let cancelled = false;
        void connect()
            .then(async (s) => {
                const { data } = (await (await request(`conversations/${s.id}`, undefined, s.token)).json()) as { data: ConversationDetail };
                if (!cancelled && !running.current && session.current === s) applyDetail(data);
            })
            .catch((e) => {
                if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to restore chat. Start a new chat.');
            });
        return () => {
            cancelled = true;
        };
    }, [ready, connect, request, storageKey, applyDetail]);
    useEffect(() => {
        if (pane.current && preserveScroll.current) {
            const { height, top } = preserveScroll.current;
            pane.current.scrollTop = top + pane.current.scrollHeight - height;
            preserveScroll.current = null;
        } else pane.current?.scrollTo({ top: pane.current.scrollHeight, behavior: 'smooth' });
    }, [messages]);
    const lastState = messages.at(-1)?.state;
    useEffect(() => {
        if (busy || !ready || unavailable || !lastState || !['pending', 'generating', 'cancelling'].includes(lastState)) return;
        const abort = new AbortController();
        let inFlight = false;
        const timer = setInterval(() => {
            const s = session.current;
            if (inFlight || !s?.token) return;
            inFlight = true;
            void request(`conversations/${s.id}`, undefined, s.token, abort.signal)
                .then((r) => r.json() as Promise<{ data: ConversationDetail }>)
                .then(({ data }) => {
                    if (!abort.signal.aborted && session.current === s) applyDetail(data);
                })
                .catch(() => undefined)
                .finally(() => {
                    inFlight = false;
                });
        }, 2000);
        return () => {
            clearInterval(timer);
            abort.abort();
        };
    }, [busy, ready, unavailable, lastState, request, applyDetail]);
    async function loadOlder() {
        if (!beforeTurn || loadingOlder || running.current) return;
        setLoadingOlder(true);
        try {
            const s = await connect();
            const { data } = (await (await request(`conversations/${s.id}`, undefined, s.token, undefined, beforeTurn)).json()) as { data: ConversationDetail };
            if (mounted.current && session.current === s) {
                if (pane.current) preserveScroll.current = { height: pane.current.scrollHeight, top: pane.current.scrollTop };
                applyDetail(data, true);
            }
        } catch (e) {
            if (mounted.current) setError(e instanceof Error ? e.message : 'Unable to load earlier messages.');
        } finally {
            if (mounted.current) setLoadingOlder(false);
        }
    }
    async function send(input?: Pending) {
        const text = (input?.message ?? question).trim();
        if (!text || running.current || !ready || unavailable || !config) return;
        running.current = true;
        setBusy(true);
        setError('');
        setRetry(null);
        setQuestion('');
        const pending = input ?? { requestId: crypto.randomUUID(), message: text };
        activeRequest.current = pending.requestId;
        const controller = new AbortController();
        stream.current = controller;
        let admitted = false;
        try {
            const s = await connect();
            const now = new Date().toISOString();
            setMessages((previous) => {
                if (previous.some((m) => m.requestId === pending.requestId))
                    return previous.map((m) => (m.requestId === pending.requestId && m.role === 'assistant' ? { ...m, content: '', state: 'pending', citations: [] } : m));
                const turn = (previous.at(-1)?.turn ?? 0) + 1;
                const base = { requestId: pending.requestId, turn, citations: [], modelKey: null, usageOperationId: null, errorCode: null, createdAt: now };
                return [
                    ...previous,
                    { ...base, id: crypto.randomUUID(), role: 'user', content: text, state: 'completed' },
                    { ...base, id: crypto.randomUUID(), role: 'assistant', content: '', state: 'pending' },
                ];
            });
            const response = await request(`conversations/${s.id}/messages`, pending, s.token, controller.signal);
            admitted = true;
            if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) throw new Error('The response was interrupted. Reconnect to check it.');
            for await (const event of readChatEvents(response.body, controller.signal)) {
                if (!mounted.current) break;
                if (event.type === 'delta')
                    setMessages((prev) => prev.map((m) => (m.requestId === pending.requestId && m.role === 'assistant' ? { ...m, state: 'generating', content: m.content + event.data.text } : m)));
                if (event.type === 'sources') setMessages((prev) => prev.map((m) => (m.requestId === pending.requestId && m.role === 'assistant' ? { ...m, citations: event.data.citations } : m)));
                if (event.type === 'done')
                    setMessages((prev) =>
                        prev.map((m) => (m.requestId === pending.requestId && m.role === 'assistant' ? { ...m, state: event.data.reason === 'cancelled' ? 'cancelled' : 'completed' } : m)),
                    );
                if (event.type === 'error') throw new Error(event.data.message);
            }
        } catch (e) {
            if (mounted.current) {
                setError(controller.signal.aborted ? 'Response stopped.' : e instanceof Error ? e.message : config.widget.errorMessage);
                if (!controller.signal.aborted) setRetry(pending);
                setMessages((prev) =>
                    prev.map((m) =>
                        m.requestId === pending.requestId && m.role === 'assistant' && ['pending', 'generating'].includes(m.state)
                            ? { ...m, state: controller.signal.aborted ? 'cancelled' : 'interrupted' }
                            : m,
                    ),
                );
                if (!admitted && session.current) session.current.token = undefined;
            }
        } finally {
            const s = session.current;
            if (s?.token) {
                try {
                    const { data } = (await (await request(`conversations/${s.id}`, undefined, s.token)).json()) as { data: ConversationDetail };
                    if (mounted.current && session.current === s) applyDetail(data);
                } catch {}
            }
            running.current = false;
            activeRequest.current = null;
            if (mounted.current) setBusy(false);
        }
    }
    async function stop() {
        const s = session.current,
            rid = activeRequest.current;
        stream.current?.abort();
        if (s?.token && rid) await request(`conversations/${s.id}/requests/${rid}/cancel`, {}, s.token).catch(() => undefined);
    }
    function reset() {
        if (running.current) return;
        try {
            sessionStorage.removeItem(storageKey);
        } catch {}
        session.current = null;
        earliestTurn.current = undefined;
        setBeforeTurn(null);
        setMessages([]);
        setRetry(null);
        setError('');
        setQuestion('');
    }
    const widget = config?.widget;
    return (
        <main className={'public-chat-shell ' + (parentOrigin ? 'is-embedded' : 'is-hosted')}>
            <section
                className={'public-chat-card theme-' + (config?.appearance.theme ?? 'light') + ' radius-' + (widget?.radius ?? 'soft')}
                dir={widget?.locale === 'ur' ? 'rtl' : 'ltr'}
                lang={widget?.locale ?? 'en'}
                style={{ '--public-accent': config?.appearance.accent ?? '#4361ee' } as CSSProperties}
            >
                <header className="public-chat-header">
                    <div className="public-chat-identity">
                        {config?.hasAvatar && <Image unoptimized src={endpoint('avatar')} alt="" width={40} height={40} />}
                        <div>
                            <h1>{config?.name ?? 'AI assistant'}</h1>
                            <p>{widget?.subtitle ?? 'How can we help?'}</p>
                        </div>
                    </div>
                    <div>
                        <button type="button" onClick={reset} disabled={busy}>
                            New chat
                        </button>
                        {parentOrigin && (
                            <button type="button" aria-label="Close chat" onClick={() => window.parent.postMessage({ protocol: 'ai-chat-v1', type: 'close', botId, nonce }, parentOrigin)}>
                                ×
                            </button>
                        )}
                    </div>
                </header>
                <div className="public-chat-messages" ref={pane}>
                    {beforeTurn !== null && (
                        <button className="public-chat-history" type="button" disabled={busy || loadingOlder} onClick={() => void loadOlder()}>
                            {loadingOlder ? 'Loading…' : 'Load earlier messages'}
                        </button>
                    )}
                    <ChatTranscript
                        messages={messages}
                        greeting={config?.greeting ?? 'Loading your assistant…'}
                        publicView
                        onCitation={(c) => {
                            if (c.url && /^https?:\/\//i.test(c.url)) window.open(c.url, '_blank', 'noopener,noreferrer');
                        }}
                    />
                    {!messages.length && ready && config?.available && (
                        <div className="public-chat-suggestions">
                            {widget?.suggestedQuestions.map((q) => (
                                <button type="button" key={q.label} disabled={busy} onClick={() => void send({ requestId: crypto.randomUUID(), message: q.message })}>
                                    {q.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                {unavailable && (
                    <p className="public-chat-alert" role="status">
                        {widget?.offlineMessage ?? 'This assistant is currently unavailable.'}
                    </p>
                )}
                {error && (
                    <p className="public-chat-alert" role="alert">
                        {error} {retry && !busy && <button onClick={() => void send(retry)}>Reconnect to request</button>}
                    </p>
                )}
                <form
                    className="public-chat-composer"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void send();
                    }}
                >
                    <label className="sr-only" htmlFor="public-question">
                        Your message
                    </label>
                    <textarea
                        id="public-question"
                        maxLength={500}
                        rows={2}
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder={widget?.inputPlaceholder ?? 'Ask a question…'}
                        disabled={!ready || unavailable || busy || !config}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                void send();
                            }
                        }}
                    />
                    {busy ? (
                        <button type="button" onClick={() => void stop()}>
                            Stop
                        </button>
                    ) : (
                        <button type="submit" disabled={!ready || unavailable || !config || !question.trim()}>
                            Send
                        </button>
                    )}
                </form>
                <p className="public-chat-disclosure">{widget?.disclosure ?? 'AI responses may be inaccurate.'}</p>
            </section>
        </main>
    );
}
