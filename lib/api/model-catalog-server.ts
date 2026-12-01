import 'server-only';
import { cookies } from 'next/headers';
import { requireApiSession } from '@/lib/auth/authorization';
import { accessCookie } from '@/lib/auth/server';
import { apiRequest, backendFailure } from './server';
export async function modelCatalogRequest(path = '', method: 'GET' | 'POST' | 'PATCH' = 'GET', body?: unknown) {
    await requireApiSession([method === 'GET' ? 'ai_models.read' : path.startsWith('providers/') ? 'ai_providers.manage' : 'ai_models.manage']);
    const response = await apiRequest('ai-models' + (path ? '/' + path : ''), { method, body, access: (await cookies()).get(accessCookie)?.value, timeoutMs: 12000 });
    if (!response.ok) await backendFailure(response);
    return response;
}
