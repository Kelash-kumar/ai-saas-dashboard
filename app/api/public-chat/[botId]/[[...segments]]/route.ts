import { serverConfig } from '@/config/server';
import { checkOrigin } from '@/lib/api/server';
import { AuthError } from '@/lib/auth/server';
import { readJsonBody } from '@/lib/api/request-body';
type Context = { params: Promise<{ botId: string; segments?: string[] }> };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const GET = (r: Request, c: Context) => handle(r, c);
export const POST = (r: Request, c: Context) => handle(r, c);
async function handle(request: Request, context: Context) {
    try {
        const { botId, segments: s = [] } = await context.params;
        const read = request.method === 'GET';
        const valid =
            uuid.test(botId) &&
            (read
                ? (s.length === 1 && ['config', 'avatar'].includes(s[0] ?? '')) || (s.length === 2 && s[0] === 'conversations' && uuid.test(s[1] ?? ''))
                : (s.length === 1 && s[0] === 'sessions') ||
                  (s[0] === 'conversations' &&
                      uuid.test(s[1] ?? '') &&
                      ((s.length === 3 && s[2] === 'messages') || (s.length === 5 && s[2] === 'requests' && uuid.test(s[3] ?? '') && s[4] === 'cancel'))));
        if (!valid) throw new AuthError(404, 'Unsupported public chat operation.');
        if (!read) checkOrigin(request);
        const origin = new URL(request.url).searchParams.get('origin') ?? serverConfig.origin.origin;
        if (origin.length > 256) throw new AuthError(400, 'Invalid website origin.');
        const headers: Record<string, string> = { Origin: serverConfig.origin.origin, Accept: s.at(-1) === 'messages' ? 'text/event-stream' : 'application/json' };
        // Public routes never forward dashboard cookies or dashboard access tokens.
        if (s[0] === 'conversations') headers.Authorization = request.headers.get('authorization') ?? '';
        let body: string | undefined;
        if (!read) {
            const parsed = await readJsonBody(request, 4096, { tooLarge: 'Message is too large.', invalid: 'Invalid chat data.' });
            body = JSON.stringify(s[0] === 'sessions' && parsed && typeof parsed === 'object' ? { ...parsed, origin } : parsed);
            headers['Content-Type'] = 'application/json';
        }
        const url = new URL(`public-chat/${botId}/${s.join('/')}`, serverConfig.baseUrl.href.replace(/\/?$/, '/'));
        url.searchParams.set('origin', origin);
        if (read && s[0] === 'conversations') {
            const before = new URL(request.url).searchParams.get('beforeTurn');
            if (before !== null) url.searchParams.set('beforeTurn', before);
        }
        const response = await fetch(url, {
            method: request.method,
            headers,
            body,
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(s.at(-1) === 'messages' ? 90000 : 10000)]),
        });
        const out = new Headers({ 'Content-Type': response.headers.get('content-type') ?? 'application/json', 'Cache-Control': 'no-store, no-transform', 'X-Content-Type-Options': 'nosniff' });
        const retryAfter = response.headers.get('retry-after');
        if (retryAfter && /^[0-9]{1,4}$/.test(retryAfter)) out.set('Retry-After', retryAfter);
        if (s[0] === 'config' && response.ok) {
            const incoming = request.headers.get('origin');
            if (incoming && incoming !== origin) throw new AuthError(403, 'Website origin mismatch.');
            if (incoming) out.set('Access-Control-Allow-Origin', incoming);
            out.set('Vary', 'Origin');
        }
        if (s.at(-1) === 'messages') out.set('X-Accel-Buffering', 'no');
        return new Response(response.body, { status: response.status, headers: out });
    } catch (error) {
        return Response.json(
            { message: error instanceof AuthError ? error.message : 'Chat is temporarily unavailable.' },
            { status: error instanceof AuthError ? error.status : 503, headers: { 'Cache-Control': 'no-store' } },
        );
    }
}
