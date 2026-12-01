import { usageAdminRequest } from '@/lib/api/usage-server';
import { checkOrigin } from '@/lib/api/server';
import { readJsonBody } from '@/lib/api/request-body';
import { authFailure, AuthError, json } from '@/lib/auth/server';
type Context = { params: Promise<{ segments?: string[] }> };
async function handle(request: Request, context: Context, method: 'GET' | 'PATCH' | 'POST') {
    try {
        if (method !== 'GET') checkOrigin(request);
        const { segments = [] } = await context.params;
        const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        const allowed =
            (segments.length === 0 && method === 'GET') ||
            (segments.length === 1 && uuid.test(segments[0] ?? '') && method !== 'POST') ||
            (segments.length === 4 && uuid.test(segments[0] ?? '') && segments[1] === 'operations' && uuid.test(segments[2] ?? '') && segments[3] === 'reconcile' && method === 'POST');
        if (!allowed) throw new AuthError(405, 'Unsupported usage operation.');
        let body: unknown;
        if (method !== 'GET') {
            body = await readJsonBody(request, 4096, { tooLarge: 'Usage data is too large.', invalid: 'Invalid usage data.' });
        }
        const response = await usageAdminRequest(segments.join('/'), method, body);
        return json(await response.json(), response.status);
    } catch (error) {
        return authFailure(error);
    }
}
export const GET = (request: Request, context: Context) => handle(request, context, 'GET');
export const PATCH = (request: Request, context: Context) => handle(request, context, 'PATCH');
export const POST = (request: Request, context: Context) => handle(request, context, 'POST');
