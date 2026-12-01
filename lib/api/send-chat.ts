import { ApiError, renewAccess } from './client';
import { readChatEvents, ChatStreamError } from './chat-stream';
import type { ChatEvent } from '@/lib/contracts/chat-v1.generated';
export async function* sendChat(path: string, body: { requestId: string; message: string }, signal: AbortSignal): AsyncGenerator<ChatEvent> {
    if (!path.startsWith('/api/workspaces/')) throw new Error('Invalid chat path.');
    const response = await fetch(path, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify(body),
        signal,
        cache: 'no-store',
    });
    if (response.status === 401) {
        if (await renewAccess()) throw new ApiError(409, 'Your session was renewed. Reconnect to this request.');
        throw new ApiError(401, 'Your session expired. Sign in again.');
    }
    if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { message?: unknown } | null;
        throw new ApiError(response.status, typeof result?.message === 'string' ? result.message : 'Unable to start this response.');
    }
    if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) throw new ChatStreamError();
    yield* readChatEvents(response.body, signal);
}
