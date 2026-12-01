import { redirect } from 'next/navigation';
import { workspaceForBotPage } from '@/lib/api/bot-page-data';
import { listChatModels } from '@/lib/api/chatbot-server';
import { CreateBot } from '@/components/chatbots/create-bot';

export default async function NewBotPage({ params }: { params: Promise<{ workspaceId: string }> }) {
    const { workspaceId } = await params;
    const workspace = await workspaceForBotPage(workspaceId);
    if (workspace.role === 'viewer') redirect('/w/' + workspaceId + '/bots');
    const models = await listChatModels(workspaceId);
    return <CreateBot workspace={workspace} models={models} />;
}
