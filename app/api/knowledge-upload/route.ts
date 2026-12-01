import { cookies } from 'next/headers';
import { serverConfig } from '@/config/server';
import { accessCookie, authFailure, AuthError, json } from '@/lib/auth/server';
import { checkOrigin, backendFailure } from '@/lib/api/server';

export const runtime = 'nodejs';
export async function PUT(request: Request) {
    try {
        checkOrigin(request);
        const access = (await cookies()).get(accessCookie)?.value;
        if (!access) throw new AuthError(401, 'Please sign in again.');
        const query = new URL(request.url).searchParams;
        const ids = ['workspace', 'bot', 'source'].map((key) => query.get(key));
        const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        if (ids.some((id) => !id || !uuid.test(id))) throw new AuthError(400, 'Invalid upload destination.');
        const type = request.headers.get('content-type') ?? '';
        const token = request.headers.get('x-upload-token') ?? '';
        if (!['application/pdf', 'text/plain'].includes(type) || !token || token.length > 8192 || !request.body) throw new AuthError(400, 'Invalid upload.');
        const max = type === 'text/plain' ? 2097152 : 10485760;
        if (Number(request.headers.get('content-length')) > max) throw new AuthError(413, 'File exceeds its size limit.');
        let bytes = 0;
        const body = request.body.pipeThrough(
            new TransformStream<Uint8Array, Uint8Array>({
                transform(chunk, controller) {
                    bytes += chunk.byteLength;
                    if (bytes > max) throw new AuthError(413, 'File exceeds its size limit.');
                    controller.enqueue(chunk);
                },
            }),
        );
        const options: RequestInit & { duplex: 'half' } = {
            method: 'PUT',
            body,
            duplex: 'half',
            cache: 'no-store',
            redirect: 'error',
            headers: { Authorization: 'Bearer ' + access, Origin: serverConfig.origin.origin, 'Content-Type': type, 'X-Upload-Token': token },
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(35000)]),
        };
        let response: Response;
        try {
            response = await fetch(serverConfig.baseUrl.href.replace(/\/$/, '') + `/workspaces/${ids[0]}/bots/${ids[1]}/sources/${ids[2]}/upload`, options);
        } catch {
            throw new AuthError(503, 'Upload interrupted. Remove the source and try again.');
        }
        if (!response.ok) await backendFailure(response);
        return json(await response.json(), response.status);
    } catch (error) {
        return authFailure(error);
    }
}
