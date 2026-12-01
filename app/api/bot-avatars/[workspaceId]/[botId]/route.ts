import { cookies } from 'next/headers';
import { serverConfig } from '@/config/server';
import { accessCookie, authFailure, AuthError, json } from '@/lib/auth/server';
import { checkOrigin, backendFailure } from '@/lib/api/server';
type Context = { params: Promise<{ workspaceId: string; botId: string }> };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function handle(request: Request, context: Context, upload: boolean) {
    try {
        if (upload) checkOrigin(request);
        const access = (await cookies()).get(accessCookie)?.value;
        if (!access) throw new AuthError(401, 'Please sign in again.');
        const { workspaceId, botId } = await context.params;
        const id = new URL(request.url).searchParams.get('id');
        if (!uuid.test(workspaceId) || !uuid.test(botId) || (!upload && (!id || !uuid.test(id)))) throw new AuthError(400, 'Invalid avatar destination.');
        let body: Uint8Array | undefined;
        if (upload) {
            const type = request.headers.get('content-type') ?? '';
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(type) || Number(request.headers.get('content-length')) > 2097152)
                throw new AuthError(400, 'Choose a PNG, JPEG or WebP image up to 2 MB.');
            if (!request.body) throw new AuthError(400, 'Image is missing.');
            const reader = request.body.getReader();
            const chunks: Uint8Array[] = [];
            let bytes = 0;
            try {
                for (;;) {
                    const part = await reader.read();
                    if (part.done) break;
                    bytes += part.value.byteLength;
                    if (bytes > 2097152) {
                        await reader.cancel();
                        throw new AuthError(413, 'Image exceeds 2 MB.');
                    }
                    chunks.push(part.value);
                }
            } finally {
                reader.releaseLock();
            }
            body = new Uint8Array(bytes);
            let offset = 0;
            for (const chunk of chunks) {
                body.set(chunk, offset);
                offset += chunk.byteLength;
            }
        }
        const response = await fetch(serverConfig.baseUrl.href.replace(/\/$/, '') + `/workspaces/${workspaceId}/bots/${botId}/avatars` + (upload ? '' : '/' + id), {
            method: upload ? 'POST' : 'GET',
            headers: { Authorization: 'Bearer ' + access, Origin: serverConfig.origin.origin, ...(upload ? { 'Content-Type': request.headers.get('content-type') ?? '' } : {}) },
            body: body as BodyInit | undefined,
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
        });
        if (!response.ok) await backendFailure(response);
        if (upload) return json(await response.json(), response.status);
        return new Response(await response.arrayBuffer(), {
            headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", Vary: 'Cookie' },
        });
    } catch (error) {
        return authFailure(error);
    }
}
export const POST = (request: Request, context: Context) => handle(request, context, true);
export const GET = (request: Request, context: Context) => handle(request, context, false);
