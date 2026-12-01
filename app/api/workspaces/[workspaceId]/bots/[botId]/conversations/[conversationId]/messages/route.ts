import { workspaceRequest } from '@/lib/api/workspace-server';
import { checkOrigin } from '@/lib/api/server';
import { readJsonBody } from '@/lib/api/request-body';
import { authFailure, AuthError } from '@/lib/auth/server';
export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string; botId: string; conversationId: string }> }) {
    try {
        checkOrigin(request);
        const { workspaceId, botId, conversationId } = await params;
        const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        if (![workspaceId, botId, conversationId].every((id) => uuid.test(id))) throw new AuthError(404, 'Conversation not found.');
        const body = await readJsonBody(request, 4096, { tooLarge: 'Question is too large.', invalid: 'Invalid chat request.' });
        const upstream = await workspaceRequest(`${workspaceId}/bots/${botId}/conversations/${conversationId}/messages`, 'POST', body, {
            signal: request.signal,
            accept: 'text/event-stream',
            timeoutMs: 100000,
        });
        if (!upstream.body || !upstream.headers.get('content-type')?.includes('text/event-stream')) {
            await upstream.body?.cancel();
            throw new AuthError(502, 'Unexpected chat stream.');
        }
        return new Response(upstream.body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' } });
    } catch (error) {
        return authFailure(error);
    }
}
