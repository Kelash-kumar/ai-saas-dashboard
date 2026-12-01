import { workspaceRequest } from '@/lib/api/workspace-server';
import { checkOrigin } from '@/lib/api/server';
import { readJsonBody } from '@/lib/api/request-body';
import { authFailure, AuthError, json } from '@/lib/auth/server';

type Context = { params: Promise<{ segments?: string[] }> };
export const GET = (request: Request, context: Context) => handle(request, context, 'GET');
export const POST = (request: Request, context: Context) => handle(request, context, 'POST');
export const PATCH = (request: Request, context: Context) => handle(request, context, 'PATCH');
export const DELETE = (request: Request, context: Context) => handle(request, context, 'DELETE');
async function handle(request: Request, context: Context, method: 'GET' | 'POST' | 'PATCH' | 'DELETE') {
    try {
        if (method !== 'GET') checkOrigin(request);
        const { segments = [] } = await context.params;
        const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        const [id, operation, userId] = segments;
        const publication =
            !!id &&
            uuid.test(id) &&
            operation === 'bots' &&
            !!userId &&
            uuid.test(userId) &&
            segments[3] === 'publication' &&
            (segments.length === 4 || (segments.length === 5 && segments[4] === 'pause'));
        const conversations =
            !!id &&
            uuid.test(id) &&
            operation === 'bots' &&
            !!userId &&
            uuid.test(userId) &&
            segments[3] === 'conversations' &&
            (segments.length === 4 ||
                (segments.length === 5 && uuid.test(segments[4] ?? '')) ||
                (segments.length === 8 && uuid.test(segments[4] ?? '') && segments[5] === 'requests' && uuid.test(segments[6] ?? '') && segments[7] === 'cancel'));
        const usage =
            !!id &&
            uuid.test(id) &&
            ((operation === 'usage' && (segments.length === 2 || (segments.length === 3 && userId === 'recover'))) ||
                (operation === 'bots' && !!userId && uuid.test(userId) && segments.length === 4 && segments[3] === 'limits'));
        const retrieval = !!id && uuid.test(id) && operation === 'bots' && !!userId && uuid.test(userId) && segments[3] === 'retrieval';
        const retrievalValid =
            retrieval &&
            ((segments.length === 5 && segments[4] === 'search') || (segments.length === 6 && segments[4] === 'citations' && /^[0-9a-f-]{36}\.[1-9][0-9]{0,8}\.[0-9]{1,8}$/i.test(segments[5] ?? '')));
        const knowledge = operation === 'bots' && !!userId && uuid.test(userId) && segments[3] === 'sources';
        const knowledgeValid =
            knowledge &&
            uuid.test(id ?? '') &&
            (segments.length === 4 ||
                (segments.length === 5 && (['uploads', 'text', 'website'].includes(segments[4] ?? '') || uuid.test(segments[4] ?? ''))) ||
                (segments.length === 6 && uuid.test(segments[4] ?? '') && ['retry', 'text', 'uploads', 'website'].includes(segments[5] ?? '')) ||
                (segments.length === 7 && uuid.test(segments[4] ?? '') && segments[5] === 'website' && ['discover', 'select'].includes(segments[6] ?? '')));
        const valid =
            publication ||
            conversations ||
            usage ||
            retrievalValid ||
            knowledgeValid ||
            (segments.length <= 3 && (!id || uuid.test(id)) && (!operation || ['members', 'transfer', 'bots', 'models'].includes(operation)) && (!userId || uuid.test(userId)));
        const allowed = publication
            ? segments.length === 4
                ? ['GET', 'POST']
                : ['POST']
            : conversations
              ? segments.length === 4
                  ? ['GET', 'POST']
                  : segments.length === 5
                    ? ['GET']
                    : ['POST']
              : usage
                ? operation === 'bots'
                    ? ['PATCH']
                    : userId === 'recover'
                      ? ['POST']
                      : ['GET', 'PATCH']
                : retrievalValid
                  ? segments[4] === 'search'
                      ? ['POST']
                      : ['GET']
                  : knowledgeValid
                    ? segments.length === 4
                        ? ['GET']
                        : segments.length === 7 || ['uploads', 'text', 'website'].includes(segments[4] ?? '') || ['retry', 'uploads'].includes(segments[5] ?? '')
                          ? ['POST']
                          : segments[5] === 'website'
                            ? ['GET']
                            : segments[5] === 'text'
                              ? ['PATCH']
                              : ['GET', 'DELETE']
                    : !id
                      ? ['GET', 'POST']
                      : !operation
                        ? ['GET', 'PATCH', 'DELETE']
                        : operation === 'transfer' && !userId
                          ? ['POST']
                          : operation === 'models' && !userId
                            ? ['GET']
                            : operation === 'bots'
                              ? userId
                                  ? ['GET', 'PATCH', 'DELETE']
                                  : ['GET', 'POST']
                              : operation === 'members'
                                ? userId
                                    ? ['PATCH', 'DELETE']
                                    : ['GET', 'POST']
                                : [];
        if (!valid || !allowed.includes(method)) throw new AuthError(405, 'Unsupported workspace operation.');
        let body: unknown;
        if (method === 'POST' || method === 'PATCH') {
            body = await readJsonBody(request, knowledgeValid ? 131072 : operation === 'bots' ? 49152 : 4096, { tooLarge: 'Workspace data is too large.', invalid: 'Invalid workspace data.' });
        }
        const query = new URLSearchParams();
        if (method === 'GET' && conversations) {
            for (const [key, value] of new URL(request.url).searchParams) if ((segments.length === 4 ? ['page', 'channel'] : ['beforeTurn']).includes(key)) query.set(key, value);
        }
        if (method === 'GET' && operation === 'bots' && !userId) {
            for (const [key, value] of new URL(request.url).searchParams) if (['search', 'page', 'limit', 'status', 'sortBy', 'sortOrder'].includes(key)) query.set(key, value);
        }
        const response = await workspaceRequest(segments.join('/') + (query.size ? '?' + query : ''), method, body, retrievalValid ? { timeoutMs: 25000 } : {});
        return json(await response.json(), response.status);
    } catch (error) {
        return authFailure(error);
    }
}
