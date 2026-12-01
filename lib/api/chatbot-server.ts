import 'server-only';
import { workspaceRequest } from './workspace-server';
import type { BotPage, Chatbot, ChatModel } from '@/lib/chatbots/types';

export async function listChatbots(workspaceId: string, query: Record<string, string | undefined>): Promise<BotPage> {
    const params = new URLSearchParams(
        Object.entries(query).filter(([key, value]) => ['search', 'status', 'page', 'limit', 'sortBy', 'sortOrder'].includes(key) && value !== undefined) as [string, string][],
    );
    const response = await workspaceRequest(workspaceId + '/bots' + (params.size ? '?' + params : ''));
    return ((await response.json()) as { data: BotPage }).data;
}
export async function getChatbot(workspaceId: string, id: string): Promise<Chatbot> {
    return ((await (await workspaceRequest(workspaceId + '/bots/' + id)).json()) as { data: Chatbot }).data;
}
export async function listChatModels(workspaceId: string): Promise<ChatModel[]> {
    return ((await (await workspaceRequest(workspaceId + '/models')).json()) as { data: ChatModel[] }).data;
}
