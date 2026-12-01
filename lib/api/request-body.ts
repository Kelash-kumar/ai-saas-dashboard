import { ApiError } from './errors';

/** Bound memory while reading, including requests without a Content-Length header. */
export async function readJsonBody(request: Request, maximumBytes: number, messages: { tooLarge: string; invalid: string }): Promise<unknown> {
    const tooLarge = () => new ApiError(413, messages.tooLarge);
    const length = request.headers.get('content-length');
    if (length !== null && Number(length) > maximumBytes) {
        await request.body?.cancel().catch(() => undefined);
        throw tooLarge();
    }
    const reader = request.body?.getReader();
    if (!reader) throw new ApiError(400, messages.invalid);
    const decoder = new TextDecoder();
    const parts: string[] = [];
    let bytes = 0;
    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            bytes += value.byteLength;
            if (bytes > maximumBytes) {
                await reader.cancel().catch(() => undefined);
                throw tooLarge();
            }
            parts.push(decoder.decode(value, { stream: true }));
        }
        parts.push(decoder.decode());
    } finally {
        reader.releaseLock();
    }
    try {
        return JSON.parse(parts.join('')) as unknown;
    } catch {
        throw new ApiError(400, messages.invalid);
    }
}
