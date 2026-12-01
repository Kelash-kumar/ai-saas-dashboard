import { expect, test } from '@playwright/test';
import { readChatEvents, ChatStreamError } from '../../lib/api/chat-stream';
import { encodeChatEvent, MAX_CHAT_EVENT_BYTES } from '../../lib/contracts/chat-v1.generated';
import type { ChatEvent } from '../../lib/contracts/chat-v1.generated';

const start: ChatEvent = { type: 'started', data: { requestId: '11111111-1111-4111-8111-111111111111', conversationId: '22222222-2222-4222-8222-222222222222' } };
const finish: ChatEvent = { type: 'done', data: { reason: 'stop' } };
function stream(text: string, chunkBytes = 7) {
    const bytes = new TextEncoder().encode(text);
    let offset = 0;
    return new ReadableStream<Uint8Array>({
        pull(controller) {
            if (offset >= bytes.length) controller.close();
            else {
                controller.enqueue(bytes.slice(offset, offset + chunkBytes));
                offset += chunkBytes;
            }
        },
    });
}
async function collect(body: ReadableStream<Uint8Array>, signal?: AbortSignal) {
    const events: ChatEvent[] = [];
    for await (const event of readChatEvents(body, signal)) events.push(event);
    return events;
}

test('decodes split UTF-8, CRLF and heartbeat frames without buffering the whole response', async () => {
    const delta: ChatEvent = { type: 'delta', data: { text: 'السلام علیکم 👋' } };
    const body = stream(': heartbeat\r\n\r\n' + [start, delta, finish].map(encodeChatEvent).join('').replaceAll('\n', '\r\n'), 1);
    expect(await collect(body)).toEqual([start, delta, finish]);
    expect(body.locked).toBe(false);
});
test('surfaces a safe terminal server error', async () => {
    const error: ChatEvent = { type: 'error', data: { code: 'PROVIDER_UNAVAILABLE', message: 'Please try again.', retryable: true } };
    expect(await collect(stream([start, error].map(encodeChatEvent).join('')))).toEqual([start, error]);
});
for (const [name, content] of [
    ['truncated response', encodeChatEvent(start)],
    ['invalid JSON', encodeChatEvent(start) + 'event: delta\ndata: secret-provider-payload\n\n'],
    ['delta before started', 'event: delta\ndata: {"text":"hello"}\n\n'],
    ['duplicate started', encodeChatEvent(start) + encodeChatEvent(start)],
    ['duplicate usage', encodeChatEvent(start) + 'event: usage\ndata: {"inputTokens":1,"outputTokens":1}\n\n'.repeat(2)],
    ['oversized frame', 'event: delta\ndata: ' + 'x'.repeat(MAX_CHAT_EVENT_BYTES + 1)],
] as const) {
    test('rejects ' + name + ' without leaking payloads', async () => {
        const body = stream(content);
        await expect(collect(body)).rejects.toThrow(ChatStreamError);
        expect(body.locked).toBe(false);
    });
}
test('aborting a pending stream releases the reader', async () => {
    const body = new ReadableStream<Uint8Array>();
    const controller = new AbortController();
    const result = collect(body, controller.signal);
    controller.abort();
    await expect(result).rejects.toThrow();
    expect(body.locked).toBe(false);
});
