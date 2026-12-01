import { expect, test } from '@playwright/test';
import { readJsonBody } from '../../lib/api/request-body';

const messages = { tooLarge: 'Too large.', invalid: 'Invalid JSON.' };
function request(chunks: Uint8Array[], headers?: HeadersInit) {
    let index = 0;
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>(
        {
            pull(controller) {
                if (index < chunks.length) controller.enqueue(chunks[index++]!);
                else controller.close();
            },
            cancel() {
                cancelled = true;
            },
        },
        { highWaterMark: 0 },
    );
    return { value: { body, headers: new Headers(headers) } as Request, cancelled: () => cancelled, reads: () => index };
}
const encode = (text: string) => new TextEncoder().encode(text);

test('decodes JSON split inside multibyte characters at the exact byte limit', async () => {
    const bytes = encode(JSON.stringify({ text: 'السلام 👋' }));
    const input = request(Array.from(bytes, (byte) => Uint8Array.of(byte)));
    expect(await readJsonBody(input.value, bytes.length, messages)).toEqual({ text: 'السلام 👋' });
    expect(input.value.body?.locked).toBe(false);
});

test('stops reading oversized chunked bodies and releases the reader', async () => {
    const input = request([encode('1234'), encode('56'), encode('unread')]);
    await expect(readJsonBody(input.value, 5, messages)).rejects.toMatchObject({ status: 413, message: messages.tooLarge });
    expect(input.reads()).toBe(2);
    expect(input.cancelled()).toBe(true);
    expect(input.value.body?.locked).toBe(false);
});

test('rejects oversized declared bodies before reading', async () => {
    const input = request([encode('unread')], { 'content-length': '6' });
    await expect(readJsonBody(input.value, 5, messages)).rejects.toMatchObject({ status: 413 });
    expect(input.reads()).toBe(0);
    expect(input.cancelled()).toBe(true);
});

test('counts bytes even when Content-Length understates the body', async () => {
    const input = request([encode('"👋"')], { 'content-length': '2' });
    await expect(readJsonBody(input.value, 4, messages)).rejects.toMatchObject({ status: 413 });
});

test('returns the existing safe validation error for missing or malformed JSON', async () => {
    for (const input of [request([]).value, request([encode('{secret')]).value, { body: null, headers: new Headers() } as Request]) {
        await expect(readJsonBody(input, 50, messages)).rejects.toMatchObject({ status: 400, message: messages.invalid });
    }
});
