import 'server-only';
import { cookies } from 'next/headers';
import { requireApiSession } from '@/lib/auth/authorization';
import { accessCookie } from '@/lib/auth/server';
import { apiRequest, backendFailure } from './server';
export async function usageAdminRequest(path = '', method: 'GET' | 'PATCH' | 'POST' = 'GET', body?: unknown) {
    await requireApiSession(['usage.manage']);
    const response = await apiRequest('usage-admin/workspaces' + (path ? '/' + path : ''), { method, body, access: (await cookies()).get(accessCookie)?.value });
    if (!response.ok) await backendFailure(response);
    return response;
}
