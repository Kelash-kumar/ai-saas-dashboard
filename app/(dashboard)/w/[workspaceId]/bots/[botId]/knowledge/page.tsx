import { BotKnowledge } from '@/components/chatbots/bot-knowledge';
import { botForPage, workspaceForBotPage } from '@/lib/api/bot-page-data';
import { workspaceRequest } from '@/lib/api/workspace-server';
import type { KnowledgeSource } from '@/lib/knowledge/types';

export default async function KnowledgePage({ params }: { params: Promise<{ workspaceId: string; botId: string }> }) {
    const { workspaceId, botId } = await params;
    const workspace = await workspaceForBotPage(workspaceId);
    const bot = await botForPage(workspaceId, botId);
    const sources = (await (await workspaceRequest(`${workspaceId}/bots/${botId}/sources`)).json()) as { data: KnowledgeSource[] };
    return <BotKnowledge workspace={workspace} bot={bot} initialSources={sources.data} />;
}
