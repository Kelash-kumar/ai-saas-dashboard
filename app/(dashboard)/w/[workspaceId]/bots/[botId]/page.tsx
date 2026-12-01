import { workspaceForBotPage, botForPage } from '@/lib/api/bot-page-data';
import { BotOverview } from '@/components/chatbots/bot-overview';
import { workspaceRequest } from '@/lib/api/workspace-server';
import type { KnowledgeSource } from '@/lib/knowledge/types';
import type { Publication } from '@/lib/chatbots/public-types';
import type { ConversationSummary } from '@/lib/contracts/conversations.generated';

export default async function BotPage({ params }: { params: Promise<{ workspaceId: string; botId: string }> }) {
    const { workspaceId, botId } = await params;
    const workspace = await workspaceForBotPage(workspaceId);
    const bot = await botForPage(workspaceId, botId);
    const base = `${workspaceId}/bots/${botId}`;
    const [sources, publication, conversations] = await Promise.all([
        workspaceRequest(base + '/sources').then((r) => r.json() as Promise<{ data: KnowledgeSource[] }>),
        workspaceRequest(base + '/publication').then((r) => r.json() as Promise<{ data: Publication }>),
        workspaceRequest(base + '/conversations?channel=playground').then((r) => r.json() as Promise<{ data: { items: ConversationSummary[] } }>),
    ]);
    return <BotOverview workspace={workspace} bot={bot} sources={sources.data} publication={publication.data} conversations={conversations.data.items} />;
}
