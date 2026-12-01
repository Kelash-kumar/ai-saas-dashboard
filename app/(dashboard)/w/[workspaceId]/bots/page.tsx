import { workspaceForBotPage } from '@/lib/api/bot-page-data';
import { listChatbots } from '@/lib/api/chatbot-server';
import { BotList } from '@/components/chatbots/bot-list';

export default async function BotsPage({ params, searchParams }: { params: Promise<{ workspaceId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const { workspaceId } = await params;
    const workspace = await workspaceForBotPage(workspaceId);
    const raw = await searchParams;
    const query = Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
    const page = await listChatbots(workspaceId, query);
    return <BotList workspace={workspace} page={page} query={query} />;
}
