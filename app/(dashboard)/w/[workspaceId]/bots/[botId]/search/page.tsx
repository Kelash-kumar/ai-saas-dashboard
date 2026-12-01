import { BotSearch } from '@/components/chatbots/bot-search';
import { workspaceForBotPage, botForPage } from '@/lib/api/bot-page-data';
export default async function SearchPage({ params }: { params: Promise<{ workspaceId: string; botId: string }> }) {
    const { workspaceId, botId } = await params;
    const workspace = await workspaceForBotPage(workspaceId);
    const bot = await botForPage(workspaceId, botId);
    return <BotSearch workspace={workspace} bot={bot} />;
}
