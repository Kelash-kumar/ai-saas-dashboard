import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { accessCookie, requireSession } from '@/lib/auth/server';
import { apiRequest, backendFailure } from './server';
import type { Workspace, WorkspaceMember } from '@/lib/workspaces/types';

export async function workspaceRequest(
    path = '',
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET',
    body?: unknown,
    options: { timeoutMs?: number; signal?: AbortSignal; accept?: 'text/event-stream' } = {},
) {
    await requireSession();
    const response = await apiRequest('workspaces' + (path ? '/' + path : ''), { ...options, method, body, access: (await cookies()).get(accessCookie)?.value });
    if (!response.ok) await backendFailure(response);
    return response;
}
export const listWorkspaces = cache(async (): Promise<Workspace[]> => {
    return ((await (await workspaceRequest()).json()) as { data: Workspace[] }).data;
});
export async function getWorkspace(id: string): Promise<Workspace> {
    return ((await (await workspaceRequest(id)).json()) as { data: Workspace }).data;
}
export async function workspaceMembers(id: string): Promise<WorkspaceMember[]> {
    return ((await (await workspaceRequest(id + '/members')).json()) as { data: WorkspaceMember[] }).data;
}
