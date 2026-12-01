import { modelCatalogRequest } from '@/lib/api/model-catalog-server';
import { checkOrigin } from '@/lib/api/server';
import { readJsonBody } from '@/lib/api/request-body';
import { authFailure, AuthError, json } from '@/lib/auth/server';
import { validModelKey, isAiProvider } from '@/lib/contracts/ai-providers.generated';
type Context = { params: Promise<{ segments?: string[] }> };
async function handle(request: Request, context: Context, method: 'GET' | 'POST' | 'PATCH') {
    try {
        if (method !== 'GET') checkOrigin(request);
        const { segments = [] } = await context.params;
        const [key, operation] = segments;
        const providers = segments.length === 1 && key === 'providers' && method === 'GET';
        const connection =
            key === 'providers' && isAiProvider(operation ?? '') && ((segments.length === 2 && method === 'PATCH') || (segments.length === 3 && segments[2] === 'test' && method === 'POST'));
        const allowed =
            providers ||
            connection ||
            (segments.length === 0 ? method === 'GET' || method === 'POST' : segments.length === 1 ? method === 'PATCH' : segments.length === 2 && operation === 'verify' && method === 'POST');
        if (!allowed || (!providers && !connection && key && !validModelKey(key))) throw new AuthError(405, 'Unsupported model operation.');
        let body: unknown;
        if (method !== 'GET') {
            body = await readJsonBody(request, 4096, { tooLarge: 'Model data is too large.', invalid: 'Invalid model data.' });
        }
        const response = await modelCatalogRequest(segments.map(encodeURIComponent).join('/'), method, body);
        return json(await response.json(), response.status);
    } catch (error) {
        return authFailure(error);
    }
}
export const GET = (request: Request, context: Context) => handle(request, context, 'GET');
export const POST = (request: Request, context: Context) => handle(request, context, 'POST');
export const PATCH = (request: Request, context: Context) => handle(request, context, 'PATCH');
