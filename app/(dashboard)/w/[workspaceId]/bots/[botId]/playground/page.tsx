import { botForPage, workspaceForBotPage } from '@/lib/api/bot-page-data';
import { workspaceRequest } from '@/lib/api/workspace-server';
import { BotPlayground } from '@/components/chatbots/bot-playground';
import type { ConversationSummary } from '@/lib/contracts/conversations.generated';
export default async function PlaygroundPage({ params }: { params: Promise<{ workspaceId: string; botId: string }> }) {
    const { workspaceId, botId } = await params;
    const workspace = await workspaceForBotPage(workspaceId),
        bot = await botForPage(workspaceId, botId);
    const { data } = (await (await workspaceRequest(`${workspaceId}/bots/${botId}/conversations`)).json()) as { data: { items: ConversationSummary[]; page: number; total: number; limit: number } };
    return <BotPlayground workspace={workspace} bot={bot} initial={data} />;
}
