import 'server-only';
import { notFound } from 'next/navigation';
import { ApiError } from './errors';
import { getWorkspace } from './workspace-server';
import { getChatbot } from './chatbot-server';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function missing(error: unknown): never {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
}
export function workspaceForBotPage(id: string) {
    if (!uuid.test(id)) notFound();
    return getWorkspace(id).catch(missing);
}
export function botForPage(workspaceId: string, id: string) {
    if (!uuid.test(id)) notFound();
    return getChatbot(workspaceId, id).catch(missing);
}
