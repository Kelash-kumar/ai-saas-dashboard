import { workspaceForBotPage, botForPage } from '@/lib/api/bot-page-data';
import { listChatModels } from '@/lib/api/chatbot-server';
import { BotSettingsEditor } from '@/components/chatbots/bot-settings';

export default async function BotSettingsPage({ params }: { params: Promise<{ workspaceId: string; botId: string }> }) {
    const { workspaceId, botId } = await params;
    const workspace = await workspaceForBotPage(workspaceId);
    const [bot, models] = await Promise.all([botForPage(workspaceId, botId), listChatModels(workspaceId)]);
    return <BotSettingsEditor key={bot.id + bot.updatedAt} workspace={workspace} bot={bot} models={models} />;
}
