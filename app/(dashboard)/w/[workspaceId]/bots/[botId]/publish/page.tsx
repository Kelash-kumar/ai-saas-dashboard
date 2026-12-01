import { botForPage, workspaceForBotPage } from '@/lib/api/bot-page-data';
import { workspaceRequest } from '@/lib/api/workspace-server';
import { BotPublish } from '@/components/chatbots/bot-publish';
import { serverConfig } from '@/config/server';
import type { Publication } from '@/lib/chatbots/public-types';
export default async function PublishPage({ params }: { params: Promise<{ workspaceId: string; botId: string }> }) {
    const { workspaceId, botId } = await params;
    const workspace = await workspaceForBotPage(workspaceId),
        bot = await botForPage(workspaceId, botId);
    const { data } = (await (await workspaceRequest(`${workspaceId}/bots/${botId}/publication`)).json()) as { data: Publication };
    return <BotPublish workspace={workspace} bot={bot} initial={data} appOrigin={serverConfig.origin.origin} />;
}
