import { MAX_CHAT_EVENT_BYTES, parseChatEvent } from '@/lib/contracts/chat-v1.generated';
import type { ChatEvent } from '@/lib/contracts/chat-v1.generated';

export class ChatStreamError extends Error {
    readonly code = 'CHAT_STREAM_INTERRUPTED';
    constructor() {
        super('The chat response was interrupted. Please try again.');
    }
}

/** POST response transport only. Authentication and request admission belong to M7. */
export async function* readChatEvents(body: ReadableStream<Uint8Array>, signal?: AbortSignal): AsyncGenerator<ChatEvent> {
    signal?.throwIfAborted();
    const reader = body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const encoder = new TextEncoder();
    let buffer = '';
    let started = false;
    const received = new Set<string>();
    const abort = () => {
        void reader.cancel().catch(() => undefined);
    };
    signal?.addEventListener('abort', abort, { once: true });
    try {
        while (true) {
            const { value, done } = await reader.read();
            signal?.throwIfAborted();
            buffer += decoder.decode(value, { stream: !done });
            // Account for UTF-8 bytes, not JS character count. Process large network chunks frame by frame.
            let separator: RegExpExecArray | null;
            while ((separator = /\r?\n\r?\n/.exec(buffer))) {
                const frame = buffer.slice(0, separator.index);
                buffer = buffer.slice(separator.index + separator[0].length);
                if (encoder.encode(frame).length > MAX_CHAT_EVENT_BYTES) throw new ChatStreamError();
                let type = '';
                const data: string[] = [];
                for (const line of frame.split(/\r?\n/)) {
                    if (line.startsWith(':') || !line) continue;
                    const colon = line.indexOf(':');
                    const field = colon < 0 ? line : line.slice(0, colon);
                    const content = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '');
                    if (field === 'event') type = content;
                    if (field === 'data') data.push(content);
                }
                if (!data.length) continue;
                const event = parseChatEvent(type, JSON.parse(data.join('\n')));
                if (!started && event.type !== 'started') throw new ChatStreamError();
                if (event.type === 'started') {
                    if (started) throw new ChatStreamError();
                    started = true;
                }
                if (event.type === 'sources' || event.type === 'usage') {
                    if (received.has(event.type)) throw new ChatStreamError();
                    received.add(event.type);
                }
                yield event;
                if (event.type === 'done' || event.type === 'error') return;
            }
            if (encoder.encode(buffer).length > MAX_CHAT_EVENT_BYTES || done) throw new ChatStreamError();
        }
    } catch (error) {
        signal?.throwIfAborted();
        if (error instanceof ChatStreamError) throw error;
        throw new ChatStreamError();
    } finally {
        signal?.removeEventListener('abort', abort);
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
    }
}
